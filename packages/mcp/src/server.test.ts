import { describe, it, expect, beforeEach } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { applyJsonPatch } from '@iyulab/u-board/domain';
import type { ViewDocument } from '@iyulab/u-board/picture';
import { PART_KINDS, toViewDocument, type Board } from '@iyulab/u-board/domain';
import { checkBoard, emptyBoard } from '@iyulab/u-board/check';
import { UBoardClient } from './client.js';
import { DESIGNS } from './designs.js';
import { createServer } from './server.js';
import type { Looker } from './look.js';

const line = { line: { from: 's1', path: '/line', fields: { temp: { unit: '°C' } } } };
/** A grid board with one gauge — what the fake server holds as b1. */
const gaugeBoard = (): Board => ({ data: line, parts: { a: { as: 'gauge', of: 'line', show: 'temp' } }, layout: { kind: 'grid', items: ['a'] } });
/** A canvas board placing a stat at each box. */
const canvasBoard = (place: Record<string, [number, number, number, number]>): Board => ({
  data: line,
  parts: Object.fromEntries(Object.keys(place).map(id => [id, { as: 'stat', of: 'line', show: 'temp' }])),
  layout: { kind: 'canvas', size: [1600, 900], place },
});

/** A U-Board server in miniature: one workspace, its boards, and every request it was sent. */
function fakeServer() {
  const boards = new Map<string, { name: string; document: Board; revision: number }>([['b1', { name: 'Line 1', revision: 4, document: gaugeBoard() }]]);
  const requests: { method: string; path: string; headers: Record<string, string>; body?: unknown }[] = [];
  // The sources made through the tools, listed after the one the workspace starts with.
  const made: Record<string, unknown>[] = [];
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const headers = init?.headers as Record<string, string>;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const method = init?.method ?? 'GET';
    requests.push({ method, path: url.pathname, headers, body });
    if (headers.Authorization !== 'Bearer ubt_test') return json(401, { code: 'UNAUTHENTICATED' });
    if (url.pathname === '/api/token') return json(200, { workspace: { id: 'w1', name: 'Plant' }, scope: 'write', role: 'owner' });
    if (url.pathname === '/api/workspaces/w1/boards' && method === 'GET') {
      return json(200, { boards: [...boards].map(([id, b]) => ({ id, name: b.name, kind: b.document.layout.kind, updatedAt: 't' })) });
    }
    if (url.pathname === '/api/workspaces/w1/connectors' && method === 'GET') {
      return json(200, { connectors: [{ id: 's1', name: 'Plant API', baseUrl: 'https://plant.example.com', authType: 'bearer' }, ...made] });
    }
    if (url.pathname === '/api/workspaces/w1/connectors' && method === 'POST') {
      const source =
        body.type === 'static'
          ? { id: 's2', name: body.name, type: 'static', answers: body.answers, sample: body.sample === true }
          : { id: 's2', name: body.name, baseUrl: body.baseUrl, authType: body.authType };
      made.push(source);
      return json(201, source);
    }
    if (url.pathname.startsWith('/api/workspaces/w1/connectors/') && url.pathname.endsWith('/catalog')) {
      // Only the first source names a description document.
      if (!url.pathname.endsWith('/s1/catalog')) return json(409, { code: 'NO_DESCRIPTION_DOCUMENT' });
      const entry = url.searchParams.get('entry');
      const pumps = { path: '/Pumps', shape: 'set', key: ['Id'], fields: [{ name: 'Id', type: 'Edm.Int64' }, { name: 'Flow', type: 'Edm.Double', nullable: true }], query: ['$filter', '$top'] };
      if (entry !== null) return entry === '/Pumps' ? json(200, { kind: 'odata', title: 'Plant', entry: pumps }) : json(404, { code: 'NOT_FOUND' });
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const all = [{ path: '/Pumps', shape: 'set', key: ['Id'], fieldCount: 2 }, { path: '/Lines', shape: 'set', fieldCount: 1 }];
      return json(200, { kind: 'odata', title: 'Plant', total: 2, offset, entries: all.slice(offset, offset + Number(url.searchParams.get('limit') ?? 50)) });
    }
    if (url.pathname === '/api/workspaces/w1/connectors/s1/resolve') {
      if (body.ref.path === '/down') return json(200, { quality: 'disconnected', reason: 'transport', message: 'connect ECONNREFUSED' });
      if (body.ref.path === '/nowhere') return json(200, { quality: 'disconnected', reason: 'address' });
      if (body.ref.path === '/refused') return json(200, { quality: 'disconnected', reason: 'source', message: 'The key is not valid. (INFO-100)' });
      return json(200, { quality: 'live', value: { items: [{ id: 'P-101', temp: 61.5 }, { id: 'P-102', temp: 58 }] } });
    }
    if (url.pathname === '/api/workspaces/w1/boards' && method === 'POST') {
      boards.set('b2', { name: body.name, revision: 1, document: emptyBoard(body.kind) });
      return json(201, { id: 'b2', revision: 1 });
    }
    if (url.pathname === '/api/share/boards/b2/state') {
      return json(200, { evaluatedAt: '2026-10-16T09:00:00.000Z', revision: 1, parts: { n: { quality: 'disconnected', reason: 'address' }, ok: { quality: 'live' } } });
    }
    if (url.pathname === '/api/share/boards/b1/state') {
      return json(200, { evaluatedAt: '2026-10-16T09:00:00.000Z', revision: 4, parts: { a: { state: 'fault', quality: 'live' } } });
    }
    const id = url.pathname.split('/').pop()!;
    const board = boards.get(id);
    if (!board) return json(404, { code: 'NOT_FOUND' });
    const ifMatch = headers['If-Match'];
    if (ifMatch && ifMatch !== `"${board.revision}"`) return json(412, { code: 'BOARD_CHANGED', revision: board.revision });
    if (method === 'GET') {
      // A board comes with the picture its viewers draw it from, as the server answers.
      const picture = toViewDocument(board.document, { keysOf: () => [] });
      const { unplaced, notLists } = board as { unplaced?: Record<string, number>; notLists?: string[] };
      return json(200, { id, name: board.name, document: board.document, picture, ...(unplaced && { unplaced }), ...(notLists && { notLists }), revision: board.revision, updatedAt: 't' });
    }
    if (method === 'DELETE') {
      boards.delete(id);
      return new Response(null, { status: 204 });
    }
    if (method === 'PATCH') board.document = applyJsonPatch(board.document, body);
    if (body.document !== undefined) board.document = body.document;
    if (body.name !== undefined) board.name = body.name;
    board.revision += 1;
    return json(200, { id, ...(body.name !== undefined && { name: board.name }), revision: board.revision, advice: [] });
  }) as typeof fetch;

  return { boards, requests, fetchImpl };
}

let server: ReturnType<typeof fakeServer>;
let client: Client;

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean };
  const text = result.content[0].text;
  let value: unknown = text;
  try {
    value = JSON.parse(text);
  } catch {
    // the rules are text
  }
  return { value: value as any, isError: result.isError ?? false };
}

/** `look` on a board, through a looker that answers `problems` — the report's text, and what the looker was asked. */
async function looking(problems: Array<{ path?: string; message: string }> = [], quality: Record<string, number> = {}, unchecked?: number, pageLog: string[] = [], design?: string[]) {
  const asked: Array<{ request: unknown; document: ViewDocument }> = [];
  const looker: Looker = {
    look: async (request, document) => {
      asked.push({ request, document });
      return { image: 'iVBORw==', report: { picture: { width: 1600, height: 900 }, problems, quality, console: pageLog, ...(unchecked !== undefined && { unchecked }), ...(design && { design }) } };
    },
  };
  const mcp = createServer(new UBoardClient('https://board.example.com', 'ubt_test', server.fetchImpl), looker);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const viewer = new Client({ name: 'test', version: '0' });
  await Promise.all([mcp.connect(b), viewer.connect(a)]);
  const look = async (board: string, args: Record<string, unknown> = {}) => {
    const result = (await viewer.callTool({ name: 'look', arguments: { board, ...args } })) as { content: Array<{ type: string; text?: string }>; isError?: boolean };
    return { content: result.content, report: result.isError ? undefined : JSON.parse(result.content.at(-1)!.text!), isError: result.isError ?? false };
  };
  const call = (name: string, args: Record<string, unknown>) => viewer.callTool({ name, arguments: args }) as Promise<{ content: Array<{ type: string; text?: string }>; isError?: boolean }>;
  return { look, asked, call, viewer };
}

beforeEach(async () => {
  server = fakeServer();
  const mcp = createServer(new UBoardClient('https://board.example.com', 'ubt_test', server.fetchImpl));
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'test', version: '0' });
  await Promise.all([mcp.connect(serverTransport), client.connect(clientTransport)]);
});

describe('u-board-mcp', () => {
  it('offers few tools, each with a strict input', async () => {
    const { tools } = await client.listTools();
    expect(tools.map(t => t.name).sort()).toEqual([
      'board_state', 'create_board', 'create_source', 'delete_board', 'describe', 'describe_source', 'edit_text', 'get_board', 'list_boards', 'list_sources', 'patch_board', 'rename_board', 'sample_source', 'validate',
    ]);
    for (const tool of tools) expect(tool.inputSchema.additionalProperties, tool.name).toBe(false);
  });

  it('writes no open object as an empty schema — a widely used tool-call parser rewrites the values under one', async () => {
    const { tools } = await client.listTools();
    const empty: string[] = [];
    const walk = (node: unknown, at: string) => {
      if (!node || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node)) {
        if (key === 'additionalProperties' && value && typeof value === 'object' && Object.keys(value).length === 0) empty.push(at);
        walk(value, `${at}.${key}`);
      }
    };
    for (const tool of tools) walk(tool.inputSchema, tool.name);
    expect(empty).toEqual([]);
  });

  it('describes its topics, the rules — the tools, then the board language — and a part of the schema', async () => {
    expect((await call('describe')).value.topics.rules).toContain('Read this first');
    const { value: rules } = await call('describe', { topic: 'rules' });
    expect(rules).toContain('## JSON Patch');
    expect(rules).toContain('# Writing a board');
    expect(rules.indexOf('## JSON Patch')).toBeLessThan(rules.indexOf('# Writing a board'));
    // A server offers the lists, the sources and the picture — and the rules name them.
    for (const name of ['list_boards', 'create_board', 'create_source', 'board_state']) expect(rules, name).toContain(name);
    expect((await call('describe', { topic: 'schema', pointer: '/$defs/query' })).value).toHaveProperty('properties');
    const lost = await call('describe', { topic: 'schema', pointer: '/nowhere' });
    expect(lost.isError).toBe(true);
    expect(lost.value.error).toContain('/$defs/query');
    expect((await call('describe', { topic: 'canvas' })).isError).toBe(true);
  });

  it('keeps the topic list within its budget, and the rules within theirs — what an assistant reads before it can write', async () => {
    expect(JSON.stringify((await call('describe')).value).length).toBeLessThan(1300);
    expect((await call('describe', { topic: 'rules' })).value.length).toBeLessThan(25_500);
  });

  it('gives a finished look by name — a board that passes the check, within what one read should cost — and names them all in the rules', async () => {
    const rules = (await call('describe', { topic: 'rules' })).value as string;
    for (const [name, design] of Object.entries(DESIGNS)) {
      const { value } = await call('describe', { topic: `design:${name}` });
      expect(value).toMatchObject({ design: name, suits: design.suits, board: { layout: { kind: 'canvas', size: [1600, 900] } } });
      expect(checkBoard(design.board).issues, name).toEqual([]);
      expect(JSON.stringify(value).length, name).toBeLessThan(6500);
      expect(rules).toContain(`- ${name} — ${design.suits}`);
    }
    const none = await call('describe', { topic: 'design:nope' });
    expect(none.isError).toBe(true);
    expect(none.value.error).toMatch(/no design "nope" — the designs are ink, /);
  });

  it('gives a kind in full — its options with their types and defaults — and several in one read, an unknown one answering why', async () => {
    const { value: gauge } = await call('describe', { topic: 'kind:gauge' });
    expect(gauge).toMatchObject({ kind: 'gauge', reads: 'needs', options: { min: { type: 'number', default: 0 } } });
    const { value: several } = await call('describe', { topic: 'kind:gauge, stat,gauge,nope' });
    expect(Object.keys(several)).toEqual(['gauge', 'stat', 'nope']);
    expect(several.gauge).toEqual(gauge);
    expect(several.stat).toMatchObject({ kind: 'stat', own: ['trend', 'change', 'polarity', 'numerals'] });
    expect(several.nope.error).toMatch(/no kind "nope" — the kinds are/);
    // An option or a word the installed widget library has and the board language does not name yet would be refused.
    for (const kind of PART_KINDS) {
      const told = (await call('describe', { topic: `kind:${kind.kind}` })).value as { options?: Record<string, { type: string; choices?: string[] }> };
      expect(Object.keys(told.options ?? {}).sort()).toEqual([...kind.options].sort());
      for (const [option, words] of Object.entries(kind.choices ?? {})) expect(told.options![option]!.choices).toEqual([...words]);
      expect(JSON.stringify(told)).not.toMatch(/glass|segments, |lastValue|\bsegments\b.*pictogram/);
    }
    expect((await call('describe', { topic: 'kind:marker' })).value).toEqual({ kind: 'marker', shows: expect.any(String), reads: 'may', own: ['shape', 'symbol', 'note', 'labelAt'] });
    const many = Array.from({ length: 9 }, (_, i) => `k${i}`).join(',');
    expect((await call('describe', { topic: `kind:${many}` })).isError).toBe(true);
  });

  it('looks at a board as its viewers get it — the picture the server made — and says what it saw of the part', async () => {
    const { look, asked } = await looking([{ path: '/items/0', message: 'cut off' }]);
    const { content, report } = await look('b1', { focus: '/parts/a' });
    expect(content[0]).toEqual({ type: 'image', data: 'iVBORw==', mimeType: 'image/png' });
    expect(report).toMatchObject({ revision: 4, problems: [{ path: '/parts/a', message: 'cut off' }] });
    // The looker draws the picture the board is read with, up close where the part is drawn — no second read.
    expect(asked).toEqual([{ request: { board: 'b1', focus: '/items/0', width: 1600, height: 900 }, document: toViewDocument(gaugeBoard(), { keysOf: () => [] }) }]);
    expect(server.requests.some(r => r.path === '/api/share/boards/b1')).toBe(false);
    const elsewhere = await look('b1', { focus: '/items/0' });
    expect(elsewhere.isError).toBe(true);
    expect(JSON.parse(elsewhere.content[0].text!).error).toContain('focus a part: "/parts/<id>"');
  });

  it('answers with the picture the advice that stands, naming the parts by where they are in the board', async () => {
    server.boards.set('b3', { name: 'Crowded', revision: 2, document: canvasBoard({ n1: [0, 0, 200, 100], n2: [0, 0, 200, 100], n3: [900, 0, 200, 100] }) });
    const { look } = await looking();
    const whole = (await look('b3')).report;
    expect(whole.problems).toEqual([]);
    expect(whole.advice).toEqual([{ path: '/parts/n1', message: 'its box overlaps node "n2" (/parts/n2) — one widget draws over the other; move or resize one' }]);
    // Up close, only what concerns that part — named either way.
    expect((await look('b3', { focus: '/parts/n2' })).report.advice).toHaveLength(1);
    expect((await look('b3', { focus: '/parts/n3' })).report.advice).toEqual([]);
    // What is left, said in one line a writer cannot read past.
    expect(whole.status).toBe('not done — 1 piece of advice to fix');
    expect((await look('b3', { focus: '/parts/n3' })).report.status).toBe('nothing to fix on this part — look at the whole board before finishing');
  });

  it('says how many items placed by their fields were left out, as a problem of the part', async () => {
    server.boards.set('b7', { name: 'Quakes', revision: 1, document: gaugeBoard(), unplaced: { a: 3 } } as never);
    const { look } = await looking();
    const { report } = await look('b7');
    expect(report.problems).toEqual([{ path: '/parts/a', message: '3 items of "a" are not drawn: no number in the fields its place names, or outside its frame — check "at" and "frame"' }]);
    expect(report.status).toMatch(/^not done/);
  });

  it('says a data read as an object keyed by names is no list, as a problem of the data', async () => {
    server.boards.set('b8', { name: 'Keyed', revision: 1, document: gaugeBoard(), notLists: ['wells'] } as never);
    const { look } = await looking();
    const { report } = await look('b8');
    expect(report.problems).toEqual([{ path: '/data/wells', message: expect.stringContaining('"wells" is read as an object keyed by names, not a list') }]);
    expect(report.status).toMatch(/^not done/);
  });

  it('up close answers only the part’s problems, and counts only those in its status', async () => {
    server.boards.set('b6', { name: 'Apart', revision: 1, document: canvasBoard({ n0: [0, 0, 200, 100], n1: [300, 0, 200, 100], n2: [600, 0, 200, 100] }) });
    const drawn = [
      { path: '/nodes/0', message: 'its element draws up to 11 px past its box' },
      { path: '/nodes/2', message: 'its element draws up to 50 px past its box' },
      { path: '/nodes/0', message: 'its text "!" reads at 1.0:1' },
    ];
    const { look } = await looking(drawn);
    expect((await look('b6')).report.status).toBe('not done — 3 problems to fix');
    const up = (await look('b6', { focus: '/parts/n2' })).report;
    expect(up.problems).toEqual([{ path: '/parts/n2', message: drawn[1]!.message }]);
    expect(up.status).toBe('not done — 1 problem to fix on this part');
    expect((await look('b6', { focus: '/parts/n1' })).report.status).toBe('nothing to fix on this part — look at the whole board before finishing');
  });

  it('says a clean board is done', async () => {
    server.boards.set('b4', { name: 'Clean', revision: 1, document: gaugeBoard() });
    expect((await (await looking([{ message: 'x' }, { message: 'y' }])).look('b4')).report.status).toBe('not done — 2 problems to fix');
    expect((await (await looking()).look('b4')).report.status).toBe('done — nothing to fix');
  });

  it('saves a change and draws it in one call when patch_board is asked to look — the answer is what look would give, and the save is kept if the drawing fails', async () => {
    const { call, asked, viewer } = await looking([{ path: '/items/0', message: 'cut off' }]);
    const answer = await call('patch_board', { board: 'b1', revision: 4, patch: [{ op: 'add', path: '/parts/a/title', value: 'Temp' }], look: true });
    expect(answer.isError ?? false).toBe(false);
    // The picture first, then one text: the revision it saved, what was wrong while drawing, the status and the advice.
    expect(answer.content.map(c => c.type)).toEqual(['image', 'text']);
    const said = JSON.parse(answer.content.at(-1)!.text!);
    expect(said.revision).toBe(5);
    expect(said.status).toBe('not done — 1 problem to fix');
    expect(said.problems).toHaveLength(1);
    expect(asked).toHaveLength(1);
    // Asked for nothing, it answers as before: no drawing, no picture.
    const plain = await call('patch_board', { board: 'b1', revision: 5, patch: [{ op: 'add', path: '/parts/a/title', value: 'Temp 2' }] });
    expect(plain.content.map(c => c.type)).toEqual(['text']);
    expect(JSON.parse(plain.content[0]!.text!).revision).toBe(6);
    expect(asked).toHaveLength(1);
    // A refused patch draws nothing.
    const refused = await call('patch_board', { board: 'b1', revision: 1, patch: [{ op: 'add', path: '/parts/a/title', value: 'Stale' }], look: true });
    expect(refused.isError).toBe(true);
    expect(asked).toHaveLength(1);
    await viewer.close();
  });

  it('keeps a saved change when the drawing after it fails, and says so', async () => {
    const looker: Looker = { look: async () => { throw new Error('no browser'); } };
    const mcp = createServer(new UBoardClient('https://board.example.com', 'ubt_test', server.fetchImpl), looker);
    const [a, b] = InMemoryTransport.createLinkedPair();
    const viewer = new Client({ name: 'test', version: '0' });
    await Promise.all([mcp.connect(b), viewer.connect(a)]);
    const result = (await viewer.callTool({ name: 'patch_board', arguments: { board: 'b1', revision: 4, patch: [{ op: 'add', path: '/parts/a/title', value: 'Temp' }], look: true } })) as { content: Array<{ type: string; text?: string }>; isError?: boolean };
    expect(result.isError ?? false).toBe(false);
    const said = JSON.parse(result.content.at(-1)!.text!);
    expect(said.revision).toBe(5);
    expect(said.look).toContain('no browser');
    expect(server.boards.get('b1')!.revision).toBe(5);
  });

  it('offers `look` on patch_board only with a looker — without one the tool is as it was', async () => {
    const { tools } = await client.listTools();
    const patchTool = tools.find(t => t.name === 'patch_board')!;
    expect(Object.keys((patchTool.inputSchema as { properties: object }).properties)).toEqual(['board', 'revision', 'patch']);
    const { viewer } = await looking();
    const drawn = (await viewer.listTools()).tools.find(t => t.name === 'patch_board')!;
    expect(Object.keys((drawn.inputSchema as { properties: object }).properties)).toEqual(['board', 'revision', 'patch', 'look']);
    await viewer.close();
  });

  it('does not call a board done that draws nothing — a blank picture has no part to be wrong', async () => {
    server.boards.set('b4', { name: 'Blank', revision: 1, document: { parts: {}, layout: { kind: 'grid', items: [] } } });
    const { report } = await (await looking()).look('b4');
    expect(report.status).toBe('not done — 1 problem to fix');
    expect((report.problems as { message: string }[])[0]!.message).toContain('nothing is drawn');
  });

  it('does not call a sound board done while its picture has design notes', async () => {
    server.boards.set('b4', { name: 'Plain', revision: 1, document: gaugeBoard() });
    const { report } = await (await looking([], {}, undefined, [], ['nothing leads', 'type too small'])).look('b4');
    expect(report.status).toBe('nothing is broken — 2 design notes left to answer or to decide against (design), and what you see yourself');
    expect(report.design).toEqual(['nothing leads', 'type too small']);
    expect((await (await looking([{ message: 'x' }], {}, undefined, [], ['nothing leads'])).look('b4')).report.status).toMatch(/^not done — 1 problem to fix/);
  });

  it('does not call a board done over parts it could not look at — a crowded view draws markers as points, which are not page content', async () => {
    server.boards.set('b4', { name: 'Crowded', revision: 1, document: gaugeBoard() });
    const status = async (...args: Parameters<typeof looking>) => (await (await looking(...args)).look('b4')).report.status as string;
    expect(await status([], {}, 520)).toBe('nothing found in what could be read — but 520 parts are drawn as points and not checked — what is wrong with them and how current their values are is not in this report; board_state says the values');
    expect(await status([], {}, 1)).toContain('1 part is drawn as points and not checked — what is wrong with it and how current its value is');
    expect(await status([{ message: 'x' }], {}, 3)).toMatch(/^not done — 1 problem to fix — and 3 parts are drawn as points and not checked/);
    expect(await status([], {}, 0)).toBe('done — nothing to fix');
    // Up close the part itself was looked at, whatever the rest of the board is drawn as.
    expect((await (await looking([], {}, 520)).look('b1', { focus: '/parts/a' })).report.status).not.toContain('drawn as points');
  });

  it('does not call a board done while a part is disconnected — it draws its own «no value» notice', async () => {
    server.boards.set('b4', { name: 'Clean', revision: 1, document: gaugeBoard() });
    expect((await (await looking([], { disconnected: 2, stale: 1 })).look('b4')).report.status).toBe('not done — 2 disconnected parts (board_state says which, and why) to fix');
    expect((await (await looking([{ message: 'x' }], { disconnected: 1 })).look('b4')).report.status).toBe('not done — 1 problem and 1 disconnected part (board_state says which, and why) to fix');
    // Up close the count is the whole board's, not the part's.
    expect((await (await looking([], { disconnected: 2 })).look('b1', { focus: '/parts/a' })).report.status).not.toContain('disconnected');
  });

  it('does not call a board done while the page logged errors drawing it — a part can be blank with nothing else to say why', async () => {
    server.boards.set('b4', { name: 'Clean', revision: 1, document: gaugeBoard() });
    const log = ['Cannot convert undefined or null to object', 'Cannot convert undefined or null to object'];
    expect((await (await looking([], {}, undefined, log)).look('b4')).report.status).toBe('not done — 2 page errors logged while drawing (console says what) to fix');
    expect((await (await looking([{ message: 'x' }], {}, undefined, log.slice(0, 1))).look('b4')).report.status).toBe('not done — 1 problem and 1 page error logged while drawing (console says what) to fix');
    // Up close the log is the whole page's, not the part's.
    expect((await (await looking([], {}, undefined, log)).look('b1', { focus: '/parts/a' })).report.status).not.toContain('page error');
  });

  it('says when an operation or a board is wrapped in its own first key — the commonest shape mistake', async () => {
    const wrappedOp = (await client.callTool({ name: 'patch_board', arguments: { board: 'b1', patch: [{ op: { op: 'add', path: '/x', value: 1 } }] } })) as { content: { text: string }[]; isError?: boolean };
    expect(wrappedOp.isError).toBe(true);
    expect(wrappedOp.content[0].text).toContain('wrapped in "op"');
    const wrappedDoc = (await client.callTool({ name: 'validate', arguments: { document: { document: gaugeBoard() } } })) as { content: { text: string }[]; isError?: boolean };
    expect(wrappedDoc.isError).toBe(true);
    expect(wrappedDoc.content[0].text).toContain('wrapped in "document"');
    expect(server.requests.some(r => r.method !== 'GET')).toBe(false);
  });

  it('answers an unknown id with where to find the ids', async () => {
    const { value, isError } = await call('get_board', { board: 'nope' });
    expect(isError).toBe(true);
    expect(value).toMatchObject({ status: 404, code: 'NOT_FOUND', hint: expect.stringContaining('list_boards') });
  });

  it('lists the boards of the token’s workspace, reading the workspace from the token once', async () => {
    const { value } = await call('list_boards');
    expect(value).toEqual({ workspace: { id: 'w1', name: 'Plant' }, boards: [{ id: 'b1', name: 'Line 1', kind: 'grid', updatedAt: 't' }] });
    await call('list_boards');
    expect(server.requests.filter(r => r.path === '/api/token')).toHaveLength(1);
  });

  it('answers what a board shows now — each part’s state and quality — with the server’s own answer', async () => {
    const { value, isError } = await call('board_state', { board: 'b1' });
    expect(isError).toBe(false);
    expect(value).toEqual({ evaluatedAt: '2026-10-16T09:00:00.000Z', revision: 4, parts: { a: { state: 'fault', quality: 'live' } } });
    expect(server.requests.at(-1)).toMatchObject({ method: 'GET', path: '/api/share/boards/b1/state' });
  });

  it('says where to look for a reason the server names in a word — once, for the reasons that appear', async () => {
    const { value } = await call('board_state', { board: 'b2' });
    expect(value.parts.n).toEqual({ quality: 'disconnected', reason: 'address' });
    expect(Object.keys(value.hints)).toEqual(['address']);
    expect(value.hints.address).toContain('read that with a read of its own');
    // A state with no such reason is the server's own answer, nothing added.
    expect((await call('board_state', { board: 'b1' })).value.hints).toBeUndefined();
  });

  it('reads one part of a board by JSON Pointer', async () => {
    const { value } = await call('get_board', { board: 'b1', pointer: '/parts/a' });
    expect(value).toEqual({ id: 'b1', name: 'Line 1', revision: 4, kind: 'grid', pointer: '/parts/a', value: { as: 'gauge', of: 'line', show: 'temp' } });
  });

  it('patches a board on its revision, as a JSON Patch', async () => {
    const { value } = await call('patch_board', { board: 'b1', revision: 4, patch: [{ op: 'add', path: '/parts/a/title', value: 'Temp' }] });
    expect(value).toEqual({ id: 'b1', revision: 5, advice: [] });
    const sent = server.requests.find(r => r.method === 'PATCH')!;
    expect(sent.headers['Content-Type']).toBe('application/json-patch+json');
    expect(sent.headers['If-Match']).toBe('"4"');
    expect((server.boards.get('b1')!.document as Board).parts.a).toEqual({ as: 'gauge', of: 'line', show: 'temp', title: 'Temp' });
  });

  it('answers a saved change with the layout advice the picture gives, so an overlap is learnt of in the change that made it', async () => {
    server.boards.set('b3', { name: 'Crowded', revision: 2, document: canvasBoard({ n1: [0, 0, 200, 100], n2: [400, 0, 200, 100] }) });
    // Moving n2 onto n1: the answer of the patch carries what `look` would have advised, at the board's paths — no drawing needed.
    const moved = await call('patch_board', { board: 'b3', revision: 2, patch: [{ op: 'replace', path: '/layout/place/n2', value: [0, 0, 200, 100] }] });
    expect(moved.value).toEqual({ id: 'b3', revision: 3, advice: [{ path: '/parts/n1', message: 'its box overlaps node "n2" (/parts/n2) — one widget draws over the other; move or resize one' }] });
    // The look of the same board says the same thing, once — not twice.
    const { look } = await looking();
    expect((await look('b3')).report.advice).toEqual((moved.value as { advice: unknown[] }).advice);
    // Moved clear again: the answer is as saving gave it, with nothing added.
    const clear = await call('patch_board', { board: 'b3', revision: 3, patch: [{ op: 'replace', path: '/layout/place/n2', value: [400, 0, 200, 100] }] });
    expect(clear.value).toEqual({ id: 'b3', revision: 4, advice: [] });
  });

  it('keeps the change when the board cannot be read back for its layout advice', async () => {
    server.boards.set('b3', { name: 'Crowded', revision: 2, document: canvasBoard({ n1: [0, 0, 200, 100], n2: [400, 0, 200, 100] }) });
    const real = server.fetchImpl;
    let patched = false;
    // The save goes through; the read after it fails — the answer is the save's own.
    const dropping = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (patched && (init?.method ?? 'GET') === 'GET') throw new Error('the connection dropped');
      if (init?.method === 'PATCH') patched = true;
      return real(input, init);
    }) as typeof fetch;
    const mcp = createServer(new UBoardClient('https://board.example.com', 'ubt_test', dropping));
    const [a, b] = InMemoryTransport.createLinkedPair();
    const dropped = new Client({ name: 'test', version: '0' });
    await Promise.all([mcp.connect(b), dropped.connect(a)]);
    const saved = (await dropped.callTool({ name: 'patch_board', arguments: { board: 'b3', revision: 2, patch: [{ op: 'replace', path: '/layout/place/n2', value: [0, 0, 200, 100] }] } })) as { content: { text: string }[]; isError?: boolean };
    expect(saved.isError).toBeUndefined();
    expect(JSON.parse(saved.content[0].text)).toEqual({ id: 'b3', revision: 3, advice: [] });
    expect((server.boards.get('b3')!.document as Board).layout).toMatchObject({ place: { n2: [0, 0, 200, 100] } });
  });

  it('says what to do when the board was saved since', async () => {
    const { value, isError } = await call('patch_board', { board: 'b1', revision: 2, patch: [{ op: 'remove', path: '/parts/a' }] });
    expect(isError).toBe(true);
    expect(value).toMatchObject({ status: 412, code: 'BOARD_CHANGED', revision: 4, hint: expect.stringContaining('get_board again') });
  });

  it('makes a board with a first board, or an empty one of its kind', async () => {
    const document = gaugeBoard();
    expect((await call('create_board', { name: 'New', kind: 'grid', document })).value).toEqual({ id: 'b2', revision: 2, advice: [] });
    expect(server.boards.get('b2')!.document).toEqual(document);
    await call('create_board', { name: 'Blank', kind: 'canvas' });
    expect(server.boards.get('b2')!.document).toEqual({ parts: {}, layout: { kind: 'canvas', size: [1600, 900], place: {} } });
  });

  it('makes no board when its first board is refused — a retry leaves no empty boards behind', async () => {
    const before = server.boards.size;
    const { value, isError } = await call('create_board', { name: 'New', kind: 'canvas', document: gaugeBoard() });
    expect(isError).toBe(true);
    expect(value).toMatchObject({ code: 'INVALID_DOCUMENT', message: expect.stringContaining('no board was made'), issues: [{ path: '/layout/kind', message: 'expected "canvas", the kind asked for — got "grid"' }] });
    const bad = await call('create_board', { name: 'New', kind: 'grid', document: { ...gaugeBoard(), parts: { a: { as: 'metric', of: 'line' } } } });
    expect(bad.value.issues.map((i: { path: string }) => i.path)).toEqual(['/parts/a/as']);
    expect(server.boards.size).toBe(before);
    expect(server.requests.some(r => r.method === 'POST')).toBe(false);
  });

  it('deletes a board, says so as a destructive tool, and answers not found for one already gone', async () => {
    const { tools } = await client.listTools();
    expect(tools.find(t => t.name === 'delete_board')!.annotations).toMatchObject({ destructiveHint: true });
    expect((await call('delete_board', { board: 'b1' })).value).toEqual({ deleted: 'b1' });
    expect(server.boards.has('b1')).toBe(false);
    const again = await call('delete_board', { board: 'b1' });
    expect(again.isError).toBe(true);
    expect(again.value).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('renames a board in place — the same id, the board untouched', async () => {
    const before = server.boards.get('b1')!.document;
    expect((await call('rename_board', { board: 'b1', name: '  Line 1, no inspection ' })).value).toEqual({ id: 'b1', name: 'Line 1, no inspection', revision: 5 });
    expect(server.boards.get('b1')).toMatchObject({ name: 'Line 1, no inspection', document: before });
    expect(server.requests.at(-1)).toMatchObject({ method: 'PUT', body: { name: 'Line 1, no inspection' } });
    expect((await call('rename_board', { board: 'b1', name: '   ' })).isError).toBe(true);
  });

  it('validates a board, or a board with a patch, without saving — as saving checks it', async () => {
    const bad = await call('validate', { document: { ...gaugeBoard(), parts: { a: { as: 'gauge', of: 'nowhere' } } } });
    expect(bad.value.valid).toBe(false);
    expect(bad.value.issues.map((i: { path: string }) => i.path)).toEqual(['/parts/a/of']);
    const tag = { template: '<b>{{name}}</b>', props: { name: 'string' } };
    const element = { tag, spare: tag };
    const dryRun = await call('validate', {
      board: 'b1',
      patch: [{ op: 'add', path: '/elements', value: element }, { op: 'add', path: '/parts/e', value: { as: 'element', element: 'tag', props: { name: 'pump' } } }, { op: 'add', path: '/layout/items/-', value: 'e' }],
    });
    // It says the change is not saved, and on which revision to send it.
    expect(dryRun.value).toEqual({
      valid: true,
      issues: [],
      advice: [{ path: '/elements/spare', message: expect.stringContaining('no part draws "spare"') }],
      next: 'nothing is saved yet — send this patch with patch_board, on revision 4',
    });
    expect(server.requests.some(r => r.method !== 'GET')).toBe(false);
  });

  it('advises, as saving does, on a read that names its source by its name — with the id to write', async () => {
    const { value } = await call('validate', { document: { ...gaugeBoard(), data: { line: { ...line.line, from: 'plant api' } } } });
    expect(value).toMatchObject({ valid: true, advice: [{ path: '/data/line/from', message: expect.stringContaining('"from" takes its id: "s1"') }] });
    // A valid document is not saved by the check: it says so, as the check of a patch does.
    expect(value.next).toBe('nothing is saved — this checked the document you sent; to put it on the board, add its parts with patch_board');
  });

  it('reads a source asked for a given time with the zone and request time a binding will have', async () => {
    await call('sample_source', { source: 's1', path: '/obs?date={{now:yyyyMMdd}}', timeZone: 'Asia/Seoul', requestTime: { delaySeconds: 2400, stepSeconds: 3600 } });
    expect(server.requests.filter(r => r.path.endsWith('/resolve')).at(-1)!.body).toEqual({
      ref: { path: '/obs?date={{now:yyyyMMdd}}', timeZone: 'Asia/Seoul', requestTime: { delaySeconds: 2400, stepSeconds: 3600 } },
    });
  });

  it('lists the data sources, never a credential', async () => {
    expect((await call('list_sources')).value).toEqual({ sources: [{ id: 's1', name: 'Plant API', baseUrl: 'https://plant.example.com', authType: 'bearer' }] });
  });

  it('answers what a source says about itself a page at a time, and one entry in full', async () => {
    const page = await call('describe_source', { source: 's1' });
    expect(page.value).toEqual({
      source: 's1', kind: 'odata', title: 'Plant', total: 2, offset: 0,
      entries: [{ path: '/Pumps', shape: 'set', key: ['Id'], fieldCount: 2 }, { path: '/Lines', shape: 'set', fieldCount: 1 }],
    });
    expect((await call('describe_source', { source: 's1', offset: 1, limit: 1 })).value.entries.map((e: { path: string }) => e.path)).toEqual(['/Lines']);
    expect(server.requests.at(-1)!.path).toBe('/api/workspaces/w1/connectors/s1/catalog');
    const one = await call('describe_source', { source: 's1', entry: '/Pumps' });
    expect(one.value).toMatchObject({ source: 's1', entry: { path: '/Pumps', key: ['Id'], fields: [{ name: 'Id' }, { name: 'Flow', nullable: true }], query: ['$filter', '$top'] } });
  });

  it('finds a source by its name for its description, and says when the entry is not there', async () => {
    expect((await call('describe_source', { source: ' plant api' })).value).toMatchObject({ source: 's1', total: 2 });
    const missing = await call('describe_source', { source: 's1', entry: '/Nope' });
    expect(missing.isError).toBe(true);
    expect(missing.value.error).toContain('has no entry "/Nope"');
    expect((await call('describe_source', { source: 'Nobody' })).value).toMatchObject({ status: 404, hint: expect.stringContaining('list_sources') });
  });

  it('says what to do when the source names no description document', async () => {
    await call('create_source', { name: 'Table', answers: [{ path: '/a', answer: [] }] });
    const none = await call('describe_source', { source: 's2' });
    expect(none.isError).toBe(true);
    expect(none.value).toMatchObject({ status: 409, code: 'NO_DESCRIPTION_DOCUMENT', hint: expect.stringContaining('sample_source') });
  });

  it('answers what a source’s response looks like, not the response', async () => {
    const { value } = await call('sample_source', { source: 's1', path: '/readings' });
    expect(value).toEqual({
      read: true,
      quality: 'live',
      shape: { values: ['/items: array(2)', '/items/0/id: string "P-101"', '/items/0/temp: number 61.5'], lists: [{ list: '/items', items: 2, keys: ['id', 'temp'], names: { id: ['P-101', 'P-102'] } }] },
    });
    expect(server.requests.find(r => r.path.endsWith('/resolve'))!.body).toEqual({ ref: { path: '/readings' } });
    expect((await call('sample_source', { source: 's1', path: '/down' })).value).toEqual({
      read: false,
      reason: 'transport',
      message: 'connect ECONNREFUSED',
      next: expect.stringContaining('could not be reached'),
    });
  });

  it('reads a source named by its name, as people name it, and answers the id a binding takes', async () => {
    const { value } = await call('sample_source', { source: ' plant api', path: '/readings' });
    expect(value).toMatchObject({ source: 's1', note: expect.stringContaining('takes its id'), read: true, quality: 'live' });
    expect((await call('sample_source', { source: 'Nobody', path: '/readings' })).value).toMatchObject({ status: 404, hint: expect.stringContaining('list_sources') });
  });

  it('says, for a path the source has nothing at, to ask for the source’s paths rather than guess them', async () => {
    const { value } = await call('sample_source', { source: 's1', path: '/nowhere' });
    expect(value).toEqual({ read: false, reason: 'address', next: expect.stringContaining('ask the person') });
    expect(value.next).toContain('do not guess');
  });

  it('makes a source that needs no credential, and cannot be given one', async () => {
    const { value } = await call('create_source', { name: 'Open data', baseUrl: 'https://open.example.com' });
    expect(value).toEqual({ source: { id: 's2', name: 'Open data', baseUrl: 'https://open.example.com', authType: 'none' } });
    const withKey = (await client.callTool({ name: 'create_source', arguments: { name: 'x', baseUrl: 'https://x.example.com', authValue: 'k' } })) as { isError?: boolean };
    expect(withKey.isError).toBe(true);
  });

  it('makes a source that answers what is stored in it, by path — example values when no source has them — and lists its paths', async () => {
    const answers = [{ path: '/equipment', answer: [{ id: 'P1', flow: 31 }] }, { path: '/plant', answer: { shift: 'B' } }];
    const { value } = await call('create_source', { name: 'Plant (example)', answers, sample: true });
    const sent = server.requests.find(r => r.method === 'POST' && r.path.endsWith('/connectors'))!;
    expect(sent.body).toEqual({ name: 'Plant (example)', type: 'static', answers: { '/equipment': [{ id: 'P1', flow: 31 }], '/plant': { shift: 'B' } }, sample: true });
    expect(value.source).toMatchObject({ type: 'static', sample: true });
    for (const wrong of [{ name: 'x' }, { name: 'x', baseUrl: 'https://x.example.com', answers }, { name: 'x', answers, sourceError: { path: '/code' } }, { name: 'x', baseUrl: 'https://x.example.com', sample: true }, { name: 'x', answers: [{ path: '/a?b=1', answer: 1 }] }]) {
      const result = (await client.callTool({ name: 'create_source', arguments: wrong })) as { isError?: boolean };
      expect(result.isError, JSON.stringify(wrong)).toBe(true);
    }
    const { value: listed } = await call('list_sources');
    expect(listed.sources.find((s: { name: string }) => s.name === 'Plant (example)')).toEqual({ id: 's2', name: 'Plant (example)', type: 'static', sample: true, paths: ['/equipment', '/plant'] });
  });

  it('says what the source said when it answered an error with success, and who fixes it', async () => {
    const { value } = await call('sample_source', { source: 's1', path: '/refused' });
    expect(value).toEqual({ read: false, reason: 'source', message: 'The key is not valid. (INFO-100)', next: expect.stringContaining('its words are in message') });
  });

  it('makes a source with where it reports errors in an answer it gives with success', async () => {
    const sourceError = { path: '/response/header/resultCode', ok: ['00'], messagePath: '/response/header/resultMsg' };
    await call('create_source', { name: 'Portal', baseUrl: 'https://portal.example.com', sourceError });
    const sent = server.requests.find(r => r.method === 'POST' && r.path.endsWith('/connectors'))!;
    expect(sent.body).toMatchObject({ sourceError });
    const bad = (await client.callTool({ name: 'create_source', arguments: { name: 'x', baseUrl: 'https://x.example.com', sourceError: { path: 'code' } } })) as { isError?: boolean };
    expect(bad.isError).toBe(true);
  });

  it('makes a source with the description of its paths, for whoever binds to it next', async () => {
    await call('create_source', { name: 'Line', baseUrl: 'https://mes.example.com', description: 'GET /line-1.json — the line, its stations by id' });
    const sent = server.requests.find(r => r.method === 'POST' && r.path.endsWith('/connectors'))!;
    expect(sent.body).toEqual({ name: 'Line', baseUrl: 'https://mes.example.com', description: 'GET /line-1.json — the line, its stations by id', authType: 'none' });
  });

  it('refuses arguments it does not take', async () => {
    const result = (await client.callTool({ name: 'list_boards', arguments: { all: true } })) as { isError?: boolean };
    expect(result.isError).toBe(true);
  });
});
