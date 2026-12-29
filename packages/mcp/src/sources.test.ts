import { describe, expect, it } from 'vitest';
import type { Adapter } from '@iyulab/u-board/domain';
import { describeTopic } from './describe.js';
import { DocumentBoardStore } from './document-board.js';
import { snapshotAdapters } from './render-cli.js';
import { dataAdvice, storeSources, type BoardSource } from './sources.js';
import { boardTools } from './tools.js';

const PUMPS = {
  value: [
    { id: 'P1', name: 'North', area: 'A', flow: 12, limits: { high: 20 } },
    { id: 'P2', name: 'South', area: 'B', flow: 9, limits: { high: 20 }, note: 'slow' },
  ],
  count: 2,
};
const source = (): BoardSource => ({ adapter: snapshotAdapters({ plant: { '/pumps': PUMPS } }, Date.now())[0]!, name: 'Plant', description: 'GET /pumps', paths: ['/pumps'] });

const board = () => ({
  data: { pumps: { from: 'plant', path: '/pumps', list: '/value', key: 'id' } },
  parts: {
    first: { as: 'stat', of: 'pumps[P1]', show: 'flow', title: 'North' },
    all: { as: 'table', of: 'pumps', show: ['name', 'flow'] },
    each: { as: 'stat', each: 'pumps', show: 'flow' },
  },
  layout: { kind: 'grid', items: ['first', 'all', 'each'] },
});

type Tool = (name: string, input?: Record<string, unknown>) => Promise<any>;
function open(document: unknown = board(), sources: BoardSource[] | null = [source()]): { call: Tool; names: string[] } {
  const store = new DocumentBoardStore(document as never, sources ? { sources } : {});
  const tools = boardTools(store);
  return {
    names: tools.map(t => t.name),
    call: async (name, input = {}) => {
      const said = (await tools.find(t => t.name === name)!.run(input as never)).content[0]!;
      return JSON.parse((said as { text: string }).text);
    },
  };
}
const patch = (path: string, value: unknown) => ({ patch: [{ op: 'add', path, value }] });

describe('a board whose host gives its data sources', () => {
  it('offers the tools that list and sample them, and not those of a workspace', async () => {
    const { call, names } = open();
    expect(names).toEqual(expect.arrayContaining(['list_sources', 'sample_source']));
    expect(names).not.toContain('create_source');
    expect(names).not.toContain('describe_source');
    expect(open(board(), null).names).not.toContain('list_sources');
    expect(await call('list_sources')).toEqual({ sources: [{ id: 'plant', name: 'Plant', description: 'GET /pumps', paths: ['/pumps'] }] });
    const sampled = await call('sample_source', { source: 'Plant', path: '/pumps' });
    expect(sampled).toMatchObject({ source: 'plant', read: true });
    expect(JSON.stringify(sampled.shape)).toContain('/value');
    expect(JSON.stringify(await call('sample_source', { source: 'other', path: '/pumps' }))).toContain('plant');
  });

  it('draws the parts made per item from what the sources answer', async () => {
    const store = new DocumentBoardStore(board() as never, { sources: [source()] });
    expect(JSON.stringify((await store.getBoard('board')).picture)).toContain('P2');
  });

  it('says nothing of a board whose names its data has', async () => {
    expect(await open().call('validate')).toMatchObject({ valid: true, advice: [] });
  });

  it.each([
    ['a source nobody has', '/data/pumps/from', 'plnt', '/data/pumps/from', 'plant'],
    ['a path the source does not answer', '/data/pumps/path', '/pump', '/data/pumps/path', '/pumps'],
    ['a list that is not there', '/data/pumps/list', '/items', '/data/pumps/list', '/items'],
    ['a list that is not a list', '/data/pumps/list', '/count', '/data/pumps/list', 'not a list'],
    ['a key no item has', '/data/pumps/key', 'code', '/data/pumps/key', 'name'],
    ['a filter on a field no item has', '/data/pumps/where', { zone: 'A' }, '/data/pumps/where/zone', 'area'],
    ['a filter no item passes', '/data/pumps/where', { area: 'C' }, '/data/pumps/where', 'A, B'],
    ['a field read at a place no item has', '/data/pumps/fields', { top: { at: '/limits/top' } }, '/data/pumps/fields/top', '/limits/top'],
    ['a field of an item', '/parts/first/show', 'flw', '/parts/first', 'flw'],
    ['an item that is not there', '/parts/first/of', 'pumps[P9]', '/parts/first', 'P9'],
    ['a column of a table', '/parts/all/show', ['name', 'flw'], '/parts/all/show/1', 'flow'],
    ['a field of a part made per item', '/parts/each/show', 'flw', '/parts/each', 'flw'],
  ])('advises of %s, once and where it is written', async (_what, at, value, path, says) => {
    const checked = await open().call('validate', patch(at, value));
    expect(checked.valid).toBe(true);
    expect(checked.advice).toEqual([{ path, message: expect.stringContaining(says) }]);
  });

  it('advises of a field a canvas places the parts of a list by', async () => {
    const canvas = { data: board().data, parts: { each: board().parts.each }, layout: { kind: 'canvas', size: [100, 100], place: { each: { at: ['flow', 'yy'], frame: [0, 0, 100, 100] } } } };
    expect((await open(canvas).call('validate')).advice).toEqual([{ path: '/layout/place/each/at/1', message: expect.stringContaining('yy') }]);
  });

  it('keeps the change it advises of, says it once, and counts it after', async () => {
    const { call } = open();
    const first = await call('patch_board', patch('/parts/first/show', 'flw'));
    expect(first).toMatchObject({ revision: 2, advice: [{ path: '/parts/first' }] });
    const next = await call('patch_board', patch('/parts/first/title', 'N'));
    expect(next).toMatchObject({ revision: 3, advice: [], standing: expect.stringMatching(/^1 piece of advice /) });
  });

  it('does not call a field missing that only some items have, nor a name of a list with no items', async () => {
    expect((await open().call('validate', patch('/parts/each/show', 'note'))).advice).toEqual([]);
    const empty = { adapter: snapshotAdapters({ plant: { '/pumps': { value: [] } } }, Date.now())[0]! };
    expect((await open(board(), [empty]).call('validate', patch('/parts/all/show', ['nme']))).advice.filter((a: { path: string }) => a.path.startsWith('/parts/all'))).toEqual([]);
  });

  it('says nothing of a source that could not be reached', async () => {
    const down: Adapter = { id: 'plant', resolve: async () => { throw new Error('offline'); } };
    expect((await open(board(), [{ adapter: down }]).call('validate')).advice).toEqual([]);
  });

  it('asks each request once for a change, however many parts read it', async () => {
    let asked = 0;
    const { adapter } = source();
    const counted: Adapter = { id: 'plant', resolve: ref => (asked++, adapter.resolve(ref)) };
    await dataAdvice(board() as never, storeSources([{ adapter: counted }]));
    expect(asked).toBe(1);
  });

  it('says in the rules that there are sources to list, only where there are', async () => {
    expect(describeTopic('rules', undefined, new Set(['list_sources']))).toContain('list_sources first');
    expect(describeTopic('rules', undefined, new Set())).toContain('no data sources');
  });
});
