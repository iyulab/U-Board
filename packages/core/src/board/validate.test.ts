import { describe, expect, it } from 'vitest';
import { NUMERAL_SCALES } from '../numerals.js';
import { validateBoard } from './validate.js';

/** The words a scale is, as the messages list them — from the one list, not typed again. */
const SCALES = Object.keys(NUMERAL_SCALES).join(' · ');

const data = {
  equipment: { from: 'plant', path: '/plant/equipment', list: '/value', key: 'id', fields: { state: { state: 'raw' } } },
  totals: { from: 'plant', path: '/plant/totals' },
};

/** A canvas board placing every part, one under the other. */
const canvas = (parts: Record<string, unknown>, more: Record<string, unknown> = {}) => ({
  data,
  parts,
  layout: {
    kind: 'canvas', size: [400, 600],
    place: Object.fromEntries(Object.keys(parts).map((id, i) => [id, [10, 10 + i * 80, 150, 70]])),
    ...more,
  },
});

/** The problems with a board, without the advice. */
const issues = (board: unknown) => validateBoard(board).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);

describe('validateBoard', () => {
  it("refuses a placed box too small to hold a part — a size written as a scale instead of [width, height] in the canvas's units", () => {
    const part = { as: 'stat', of: 'totals', show: 'count' };
    const each = { m: { as: 'status-card', show: 'state', each: 'equipment' } };
    const tail = " canvas units — too small to draw a part in, it shows as a dot; a size is in the canvas's own units (this canvas is 400 × 600), not a scale or a ratio, and a side is at least 8";
    const placing = (place: unknown) => ({ ...canvas(each), layout: { kind: 'canvas', size: [400, 600], place: { m: place } } });
    // a box written by hand
    expect(issues(canvas({ a: part }, { place: { a: [10, 10, 1, 1] } }))).toEqual([`/layout/place/a: a box is 1 × 1${tail}`]);
    // one box of an "each" part
    expect(issues(placing({ 'PR-01': [0, 0, 100, 7] }))).toEqual([`/layout/place/m/PR-01: a box is 100 × 7${tail}`]);
    // items placed by their fields: the "size" an assistant wrote as [1, 1]
    expect(issues(placing({ at: ['x', 'y'], size: [1, 1] }))).toEqual([`/layout/place/m/size: a box is 1 × 1${tail}`]);
    // a flow's cell
    expect(issues(placing({ flow: { cell: [100, 4], columns: 2 } }))).toEqual([`/layout/place/m/flow/cell: a cell is 100 × 4${tail}`]);
    // the smallest box that is taken, a place that is a point, and an ordinary size
    expect(issues(canvas({ a: part }, { place: { a: [10, 10, 8, 8] } }))).toEqual([]);
    expect(issues(canvas({ a: part }, { place: { a: [10, 10] } }))).toEqual([]);
    expect(issues(placing({ at: ['x', 'y'], size: [260, 170] }))).toEqual([]);
  });

  it('takes a board that is right', () => {
    expect(issues(canvas({ a: { as: 'status-card', of: 'equipment[PR-01]', show: 'state' }, t: { as: 'stat', of: 'totals', show: 'count' } }))).toEqual([]);
  });

  it('says a part that draws the fields "show" names has none — it would be drawn empty, or as "[object Object]" or "NaN"', () => {
    const parts = {
      stat: { as: 'stat', of: 'equipment[PR-01]' },
      gauge: { as: 'gauge', of: 'equipment[PR-01]' },
      list: { as: 'stat-list', of: 'equipment[PR-01]' },
      card: { as: 'status-card', of: 'equipment[PR-01]', show: [] },
      bars: { as: 'bar-list', of: 'equipment' },
      statTitled: { as: 'stat', of: 'equipment[PR-01]', title: 'Stat with a title is still no field' },
    };
    expect(issues(canvas(parts))).toEqual([
      '/parts/stat/show: a stat shows one field of what it reads — give "show": "<field>"',
      '/parts/gauge/show: a gauge shows one field of what it reads — give "show": "<field>"',
      '/parts/list/show: a stat-list shows the fields "show" names — give "show": ["<field>", …], or a "title" (a list with only a title is a titled frame); without any it draws nothing',
      '/parts/card/show: a status-card shows the fields "show" names, the status of its "state" and its "meter" — give at least one, or a "title" (a card with only a title is a titled frame); without any it draws nothing',
      '/parts/bars/show: a bar-list draws a bar for a field of each item — give "show": "<field>" (or "value": "<field>"), or a "title" (a titled frame); without any it draws nothing',
      '/parts/statTitled/show: a stat shows one field of what it reads — give "show": "<field>"',
    ]);
  });

  it('takes a part with no "show" where the data supplies what it draws', () => {
    // A table, a list and a status grid take their columns, lines and cells from the data; a bar list may name its field as "value";
    // a part inside a group, or one made from a preset, is judged by what it comes to.
    const parts = {
      table: { as: 'table', of: 'equipment' },
      lines: { as: 'list', of: 'equipment' },
      grid: { as: 'status-grid', of: 'equipment' },
      bars: { as: 'bar-list', of: 'equipment', value: 'state' },
      shown: { use: 'card', of: 'equipment[PR-01]' },
      gauged: { as: 'status-card', of: 'equipment[PR-01]', state: 'state', meter: 'state' },
      // a titled frame: the skeleton of a window or a button draws its title and nothing else, by design
      frame: { as: 'status-card', of: 'equipment[PR-01]', title: 'Window' },
      framedList: { as: 'stat-list', of: 'equipment[PR-01]', title: 'Panel' },
    };
    expect(issues({ ...canvas(parts), presets: { card: { as: 'status-card', show: ['state'] } } })).toEqual([]);
  });

  it('names the sections a board has', () => {
    expect(issues({ ...canvas({}), nodes: [] })).toEqual([
      '/nodes: a board has no "nodes" — its sections are board, statuses, symbols, elements, variables, data, presets, parts, layout, triggers',
    ]);
  });

  it('says how to write an item of data, and names what there is', () => {
    expect(issues(canvas({ a: { as: 'stat', show: 'v', of: 'equipment/PR-01' } }))).toEqual([
      '/parts/a/of: an item of data is written "equipment[PR-01]" — "/" is only in the ids of parts "each" makes',
    ]);
    expect(issues(canvas({ a: { as: 'stat', show: 'v', of: 'machines[M1]' } }))).toEqual(['/parts/a/of: no data "machines" — data: equipment, totals']);
    expect(issues(canvas({ a: { as: 'stat', show: 'v', of: 'totals[T1]' } }))[0]).toContain('"totals" has no "list"');
  });

  it('checks what the fields of the items a field holds mean — a mapping, a pointer from the item, no nesting', () => {
    const withItems = (items: unknown) => ({ ...canvas({ a: { as: 'stat', of: 'queue', show: 'value' } }), data: { ...data, queue: { from: 'desk', path: '/desk/queue', fields: { value: { items } } } } });
    expect(issues(withItems({ state: { at: '/state', names: { run: 'Running' }, state: 'raw' } }))).toEqual([]);
    expect(issues(withItems('state'))).toEqual(['/data/queue/fields/value/items: "items" is { "<field>": { "at", "names", "state" } } — what each field of the items of a list this field holds means']);
    expect(issues(withItems({ state: { at: 'state' } }))).toEqual(['/data/queue/fields/value/items/state/at: "at" is where the value lives in the item, starting with "/"']);
    expect(issues(withItems({ state: { items: {} } }))[0]).toContain('/data/queue/fields/value/items/state/items: items do not nest');
  });

  it('checks the key of the items a field holds — a field of those items, only where there are items, and not nested', () => {
    const withKey = (field: unknown) => ({ ...canvas({ a: { as: 'stat', of: 'queue', show: 'value' } }), data: { ...data, queue: { from: 'desk', path: '/desk/queue', fields: { value: field } } } } as never);
    expect(issues(withKey({ items: { id: {}, state: { state: 'raw' } }, key: 'id' }))).toEqual([]);
    // the field of the items may sit elsewhere in the item, as long as the items say where
    expect(issues(withKey({ items: { code: { at: '/meta/id' }, state: {} }, key: 'meta' }))[0]).toContain('/data/queue/fields/value/key: "meta" is not a field of "items"');
    expect(issues(withKey({ key: 'id' }))).toEqual(['/data/queue/fields/value/key: "key" names the items of a list this field holds — give "items" too']);
    expect(issues(withKey({ items: { id: {} }, key: '' }))).toEqual(['/data/queue/fields/value/key: "key" is the name of the field of the items that names each one']);
    expect(issues(withKey({ items: { id: {}, tags: { key: 'id' } }, key: 'id' }))[0]).toContain('/data/queue/fields/value/items/tags/key: a "key" is for a field that holds a list');
  });

  it('checks a field the read computes from its list — an op, a field for all but a count, a list to compute from', () => {
    const derived = (derive: unknown, extra: Record<string, unknown> = {}) => ({ ...canvas({ a: { as: 'stat', of: 'equipment', show: 'down' } }), data: { ...data, equipment: { ...data.equipment, fields: { down: { derive, ...extra } } } } });
    expect(issues(derived({ op: 'count', where: { state: 'trip' } }))).toEqual([]);
    expect(issues(derived({ op: 'avg', field: 'flow' }))).toEqual([]);
    expect(issues(derived({ op: 'median', field: 'flow' }))).toEqual(['/data/equipment/fields/down/derive/op: "op" is count, sum, min, max or avg']);
    expect(issues(derived({ op: 'sum' }))).toEqual(['/data/equipment/fields/down/derive/field: a sum takes "field": the item field the number is read from']);
    expect(issues(derived({ op: 'count', field: 'flow' }))[0]).toContain('a count has no field');
    expect(issues(derived({ op: 'count', where: { state: {} } }))[0]).toContain('/derive/where');
    expect(issues(derived({ op: 'count' }, { at: '/n' }))).toEqual(['/data/equipment/fields/down/at: a derived field is not in the source — leave "at" out']);
    const noList = { ...derived({ op: 'count' }), data: { ...data, equipment: { from: 'plant', path: '/plant/equipment', fields: { down: { derive: { op: 'count' } } } } } };
    expect(issues(noList)).toContain('/data/equipment/fields/down/derive: a derived field is computed from the items of a list — this data has no "list"');
  });

  it('says a preset is not built on another preset, instead of reporting a part with no "as"', () => {
    const base = canvas({ a: { use: 'wide', of: 'equipment[PR-01]' } });
    const board = { ...base, presets: { card: { as: 'stat', show: 'v' }, wide: { use: 'card' } } };
    expect(issues(board)).toEqual(['/presets/wide/use: a preset does not use another preset — write what "card" gives into "wide", or let the part use "card" and add its own options']);
  });

  it('checks presets and each', () => {
    expect(issues(canvas({ a: { use: 'card', of: 'equipment[PR-01]' } }))[0]).toBe('/parts/a/use: no preset "card" — presets: none');
    expect(issues(canvas({ a: { as: 'stat', show: 'v', each: 'equipment', of: 'equipment[PR-01]' } }))).toContain(
      '/parts/a/of: a part with "each" takes its items from "each" — leave "of" out',
    );
    expect(issues(canvas({ a: { as: 'stat', show: 'v', each: 'totals' } }))).toContain('/parts/a/each: "each" makes a part per item of a "list" — "totals" has none');
    expect(issues({ ...canvas({ a: { use: 'card', of: 'equipment[PR-01]' } }), presets: { card: { as: 'status-card', show: 'v' } } })).toEqual([]);
  });

  it('finds a part that is not placed, and a place of no part', () => {
    const board = canvas({ a: { as: 'stat', show: 'v', of: 'totals' } });
    (board.layout as Record<string, unknown>).place = { b: [0, 0] };
    expect(issues({ ...board, parts: { a: { as: 'stat', show: 'v', of: 'totals' } } })).toEqual([
      '/layout/place/b: no part "b" — parts: a; add "/parts/b" in the same patch, or take it out of the layout',
      '/parts/a: "a" is not placed — put it in the layout (add "/layout/place/a": [x, y, width, height] in the same patch as the part), or remove it',
    ]);
  });

  it('lays out the items of a list with no key in a grid, and asks for a key to place them one by one', () => {
    const queue = { from: 'kitchen', path: '/tickets', list: '/value' };
    const parts = { t: { as: 'status-card', show: 'v', each: 'queue' } };
    expect(issues({ data: { queue }, parts, layout: { kind: 'grid', items: [['t', 3]] } })).toEqual([]);
    expect(issues({ data: { queue }, parts, layout: { kind: 'canvas', size: [400, 300], place: { t: { '1': [0, 0] } } } })).toEqual([
      '/layout/place/t: items placed one by one are named by their "key" — give "queue" a "key", or lay them out in a grid',
    ]);
  });

  it('places an each part item by item, inside its own entry', () => {
    const board = { data, parts: { m: { as: 'status-card', show: 'v', each: 'equipment' } }, layout: { kind: 'canvas', size: [400, 300], place: { m: { 'PR-01': [0, 0, 100, 60] } } } };
    expect(issues(board)).toEqual([]);
    expect(issues({ ...board, layout: { ...board.layout, place: { 'm/PR-01': [0, 0] } } })).toEqual([
      '/layout/place/m/PR-01: "m/PR-01" is an item of the "each" part "m" — place it inside it: "m": { "PR-01": [x, y, w, h], … }',
      '/parts/m: "m" is not placed — put it in the layout (add "/layout/place/m": { "at": ["<x field>", "<y field>"], "frame": [left, top, right, bottom] } in the same patch as the part), or remove it',
    ]);
  });

  it('stacks parts in a grid cell that holds a grid, and checks spans', () => {
    const parts = { map: { as: 'stat', show: 'v', of: 'totals' }, chart: { as: 'chart.bar', of: 'equipment' }, alarms: { as: 'list', of: 'equipment' } };
    const grid = (items: unknown[]) => ({ data, parts, layout: { kind: 'grid', items } });
    expect(issues(grid([['map', 8], { grid: ['chart', ['alarms', 12]], span: 4 }]))).toEqual([]);
    expect(issues(grid(['map', { id: 'right', grid: ['chart', 'alarms'] }]))).toEqual([
      '/layout/items/1: "id" names the part a cell holds — a cell holding a canvas or a grid has none: leave "id" out',
      '/parts/chart: "chart" is not placed — put it in the layout (add "/layout/items/-": "chart" in the same patch as the part), or remove it',
      '/parts/alarms: "alarms" is not placed — put it in the layout (add "/layout/items/-": "alarms" in the same patch as the part), or remove it',
    ]);
    expect(issues(grid([['map', 13], { grid: ['chart', 'alarms'], canvas: {} }]))).toEqual([
      '/layout/items/0/1: a span is a whole number of the 12 columns, 1 to 12',
      '/layout/items/1: a grid item holds one thing: a part ("id"), a "canvas" or a "grid"',
      '/parts/chart: "chart" is not placed — put it in the layout (add "/layout/items/-": "chart" in the same patch as the part), or remove it',
      '/parts/alarms: "alarms" is not placed — put it in the layout (add "/layout/items/-": "alarms" in the same patch as the part), or remove it',
    ]);
  });

  it('lays a grid in a cell out in rows that fill the cell, of whole columns', () => {
    const parts = { map: { as: 'stat', show: 'v', of: 'totals' }, a: { as: 'stat', show: 'v', of: 'totals' }, b: { as: 'stat', show: 'v', of: 'totals' }, c: { as: 'stat', show: 'v', of: 'totals' } };
    const grid = (items: unknown[]) => ({ data, parts, layout: { kind: 'grid', items } });
    expect(issues(grid([{ grid: [['a', 6], ['b', 6], 'c'], span: 4 }, ['map', 8]]))).toEqual([]);
    expect(issues(grid([{ grid: [['a', 6], 'b', ['c', 6]], span: 4 }, ['map', 8]]))).toEqual([
      '/layout/items/0/grid/1: each row of a grid in a cell fills the cell — the row before this item takes 6 of 12 (inside a cell a span is a twelfth of the cell: a row adds up to 12 — widen an item of that row by 6, or add one)',
      '/layout/items/0/grid/2: each row of a grid in a cell fills the cell — the last row takes 6 of 12 (inside a cell a span is a twelfth of the cell: a row adds up to 12 — widen an item of that row by 6, or add one)',
    ]);
    expect(issues(grid([{ grid: [['a', 4], ['b', 8]], span: 4 }, ['map', 8], 'c']))).toEqual([
      '/layout/items/0/grid/0/1: in a cell of 4 columns a span takes whole columns: one of 3, 6, 9, 12',
      '/layout/items/0/grid/1/1: in a cell of 4 columns a span takes whole columns: one of 3, 6, 9, 12',
    ]);
    expect(issues(grid([{ grid: [{ grid: ['a', 'b'] }, 'c'], span: 4 }, ['map', 8]]))).toEqual([
      '/layout/items/0/grid/0/grid: a grid in a grid in a cell is not drawn — lay its items out in the cell’s own rows',
    ]);
  });

  it("lets a group leave its size out when every part is placed with a box — its canvas is as large as the boxes reach", () => {
    const parts = { card: { as: 'status-card', show: ['state'] }, level: { as: 'gauge', show: 'level' } };
    const grouped = (place: Record<string, unknown>) => ({ data, parts: { pumps: { as: 'group', each: 'equipment', parts, place } }, layout: { kind: 'grid', items: ['pumps'] } });
    expect(issues(grouped({ card: [0, 0, 150, 140], level: [160, 0, 60, 140] }))).toEqual([]);
    // A part placed at a point has no reach: the size is then written.
    expect(issues(grouped({ card: [0, 0], level: [160, 0, 60, 140] }))).toEqual([
      '/parts/pumps/size: a group needs "size": [width, height] — or a box [x, y, width, height] for every part, which sizes the canvas as far as they reach',
    ]);
  });

  it('tells a part made per item of a data list inside a group that it goes on the board canvas, placed there by a rule', () => {
    const parts = { card: { as: 'status-card', each: 'equipment', show: ['state'] } };
    expect(issues({ data, parts: { panel: { as: 'group', size: [200, 100], parts, place: { card: [0, 0, 100, 50] } } }, layout: { kind: 'grid', items: ['panel'] } })).toEqual([expect.stringMatching(/^\/parts\/panel\/parts\/card\/each: a part inside a group is one part .* goes on the board canvas, placed there by a rule at the panel: "<part>": \{ "flow"/)]);
  });

  it('says what the parts of a group are written as when they are a list of ids', () => {
    expect(issues({ data, parts: { panel: { as: 'group', size: [200, 100], parts: ['a', 'b'], place: {} } }, layout: { kind: 'grid', items: ['panel'] } })).toEqual(["/parts/panel/parts: a group needs \"parts\": { \"<id>\": <part>, … } — the parts drawn together, written out here (a list of ids draws nothing), each placed in the group's \"place\""]);
  });

  it('says what a grid cell holding a canvas or a grid is, when it is written as a pair with an object in it', () => {
    const parts = { a: { as: 'label', title: 'A' } };
    const messages = issues({ data, parts, layout: { kind: 'grid', items: [[{ grid: [['a', 6]] }, 4], ['a', 12]] } });
    expect(messages).toContain('/layout/items/0: an item with a span is ["<part>", span] — a cell holding a canvas or a grid is an object: { "canvas": { … }, "span": n } or { "grid": [ … ], "span": n }; several cells side by side are separate items of the list');
    expect(messages.join()).not.toContain('[object Object]');
  });

  it('checks a group: its parts placed on its canvas, read of the group', () => {
    const pump = {
      as: 'group', size: [220, 140],
      parts: { card: { as: 'status-card', show: ['state'] }, level: { as: 'gauge', show: 'level' } },
      place: { card: [0, 0, 150, 140], level: [160, 0, 60, 140] },
    };
    const board = { data, presets: { pump }, parts: { pumps: { use: 'pump', each: 'equipment' } }, layout: { kind: 'grid', items: ['pumps'] } };
    expect(issues(board)).toEqual([]);
    const broken = { ...board, presets: { pump: { ...pump, place: { card: [0, 0], valve: [1, 1] } } } };
    expect(issues(broken)).toEqual([
      '/parts/pumps/parts/level: "level" is not placed in the group — put it in its "place", or remove it',
      '/parts/pumps/place/valve: no part "valve" in the group — its parts: card, level',
    ]);
  });

  it('links parts, items of each parts and parts in groups; a link with a status reads a data item', () => {
    const parts = {
      P1: { as: 'status-card', show: 'v', of: 'equipment[P1]' },
      pumps: { as: 'group', each: 'equipment', size: [100, 60], parts: { valve: { as: 'stat', show: 'state' } }, place: { valve: [0, 0] } },
    };
    const board = (links: Record<string, unknown>) => ({
      data, parts,
      layout: { kind: 'canvas', size: [800, 400], place: { P1: [0, 0], pumps: { P2: [200, 0] } }, links },
    });
    expect(issues(board({ a: { from: 'P1', to: 'pumps/P2' }, b: { from: 'pumps/P2/valve', to: 'P1', of: 'equipment[P2]', show: 'state' } }))).toEqual([]);
    expect(issues(board({ a: { from: 'P1', to: 'P9' }, b: { from: 'P1', to: 'pumps/P2', show: 'flow' } }))).toEqual([
      '/layout/links/a/to: no part "P9" to link',
      '/layout/links/b/show: a link shows a field "of" a data item — give "of" too',
    ]);
    // A key a link does not have would be stored and never drawn.
    expect(issues(board({ a: { from: 'P1', to: 'pumps/P2', color: 'blue' } }))).toEqual([
      '/layout/links/a/color: a link has no "color" — it has from, to, of, show, label, tone, route, width, weight, dash, flow, arrow',
    ]);
  });

  it('takes a flow on a link, a line or a path — always, or from a field of the item read — and not on a box', () => {
    const board = (links: Record<string, unknown>, shapes: Record<string, unknown> = {}) => canvas(
      { a: { as: 'marker', of: 'equipment[P1]' }, b: { as: 'marker', of: 'equipment[P2]' } },
      { kind: 'canvas', size: [100, 100], place: { a: [0, 0], b: [50, 50] }, links, shapes },
    );
    expect(issues(board({ l: { from: 'a', to: 'b', flow: true }, m: { from: 'a', to: 'b', of: 'equipment[P1]', flow: 'on' } }, { p: { line: [[0, 0], [9, 9]], flow: true }, q: { path: 'M0 0 L9 9', of: 'equipment[P1]', flow: 'on' } }))).toEqual([]);
    expect(issues(board({ l: { from: 'a', to: 'b', flow: 'on' }, m: { from: 'a', to: 'b', flow: 3 } }, { x: { box: [0, 0, 9, 9], flow: true }, y: { line: [[0, 0], [9, 9]], flow: 'on' } }))).toEqual([
      '/layout/shapes/x/flow: something travels along a line or a path — a box and a text have no way to run; leave "flow" out',
      '/layout/shapes/y/flow: a flow from a field reads it "of" a data item — give "of" too',
      '/layout/links/l/flow: a flow from a field reads it "of" a data item — give "of" too',
      '/layout/links/m/flow: flow is true — dots travel along the link, from "from" toward "to" — or the name of a field that is true while it flows',
    ]);
  });

  it('takes a stat’s change from a field, with a polarity only beside it', () => {
    expect(issues(canvas({ s: { as: 'stat', of: 'totals', show: 'load', change: 'delta', polarity: 'lower-better' } }))).toEqual([]);
    expect(issues(canvas({ s: { as: 'stat', of: 'totals', show: 'load', change: 5 }, t: { as: 'stat', of: 'totals', show: 'load', polarity: 'neutral' }, u: { as: 'stat', of: 'totals', show: 'load', change: 'delta', polarity: 'up' } }))).toEqual([
      '/parts/s/change: "change" names a field of the item holding how much the value moved, a number — its unit is that field’s',
      '/parts/t/polarity: "polarity" colours the change — name the field that holds it with "change"',
      '/parts/u/polarity: "polarity" is whether a rise is good — higher-better · lower-better · neutral',
    ]);
  });

  it('takes a link’s arrowheads as fixed ends or from a field, by a map of words or bands of a number', () => {
    const board = (arrow: unknown, of: string | null = 'equipment[P1]') => ({
      data, parts: { P1: { as: 'status-card', show: 'v', of: 'equipment[P1]' }, P2: { as: 'status-card', show: 'v', of: 'equipment[P2]' } },
      layout: { kind: 'canvas', size: [800, 400], place: { P1: [0, 0], P2: [200, 0] }, links: { a: { from: 'P1', to: 'P2', ...(of ? { of } : {}), arrow } } },
    });
    expect(issues(board('both', null))).toEqual([]);
    expect(issues(board({ field: 'state', map: { forward: 'end', reverse: 'start', '*': 'none' } }))).toEqual([]);
    expect(issues(board({ field: 'state', bands: ['start', 0, 'end'] }))).toEqual([]);
    expect(issues(board(true, null))).toEqual([
      '/layout/links/a/arrow: an arrow is "end", "start" or "both" — or { "field", "map": { "<raw>": "end", "*": "none" } } or { "field", "bands": ["start", 0, "end"] }',
    ]);
    expect(issues(board('forward', null))).toEqual(['/layout/links/a/arrow: "forward" is no arrowhead — use "end" (toward "to"), "start" (toward "from") or "both"']);
    expect(issues(board({ field: 'state', map: { forward: 'end' } }, null))).toEqual(['/layout/links/a/arrow: an arrow from a field reads it "of" a data item — give "of" too']);
    expect(issues(board({ field: 'state', map: { forward: 'up' } }))).toEqual(['/layout/links/a/arrow/map/forward: the ends are "end", "start", "both" or "none"']);
    expect(issues(board({ field: 'state', bands: ['start', 5, 'end', 1, 'both'] }))).toEqual(['/layout/links/a/arrow/bands/3: the numbers of bands go up']);
  });

  it("names the values a closed option takes — a widget given another would draw it its own way, without a word", () => {
    expect(issues(canvas({ g: { as: 'gauge', of: 'totals', show: 'load', form: 'dial' } }))).toEqual([
      '/parts/g/form: "dial" is not a form of a gauge — arc · segments · vertical · tank · thermometer',
    ]);
    expect(issues(canvas({ g: { as: 'gauge', of: 'totals', show: 'load', form: 'thermometer' } }))).toEqual([]);
    // An option the board reads itself, or one that takes any text, is not closed by a widget's list.
    expect(issues(canvas({ l: { as: 'list', of: 'equipment', primary: 'name', variant: 'tiles' }, h: { as: 'header', title: 'Plant', timeZone: 'Asia/Seoul' } }))).toEqual([]);
  });

  it("refuses a format the widgets do not read — written as is, a value would show as the source wrote it", () => {
    const withFormat = (format: string) => ({ data: { totals: { from: 'plant', path: '/plant/totals', fields: { load: { format } } } }, parts: { s: { as: 'stat', of: 'totals', show: 'load' } }, layout: { kind: 'grid', items: [['s', 12]] } });
    expect(issues(withFormat('HH:mm:ss'))).toEqual([
      '/data/totals/fields/load/format: "HH:mm:ss" is not a format the widgets read — number · compact · currency · percent · date · datetime · time · bytes (digits after a colon: "number:1"), or a number code such as "#,##0.0"',
    ]);
    for (const ok of ['number', 'number:2', 'compact', 'currency:KRW', 'percent', 'date', 'datetime', 'time', 'bytes', '#,##0.0', '0.00%']) expect(issues(withFormat(ok)), ok).toEqual([]);
  });

  it("refuses such a format on a part too — a chart's axes, a part's own — once where a preset holds it", () => {
    const chart = (options: object) => issues({ data: { d: { from: 'plant', path: '/d', list: '', key: 'm' } }, parts: { c: { as: 'chart.bar', of: 'd', x: 'm', y: ['v'], ...options } }, layout: { kind: 'grid', items: [['c', 12]] } });
    expect(chart({ xFormat: 'month' })).toEqual([expect.stringMatching(/^\/parts\/c\/xFormat: "month" is not a format the widgets read/)]);
    expect(chart({ yFormat: { digits: 1 } })).toEqual([expect.stringMatching(/^\/parts\/c\/yFormat: a format is a string/)]);
    expect(chart({ xFormat: 'date', yFormat: 'number:1' })).toEqual([]);
    const stat = { as: 'stat', of: 'totals', show: 'load', use: 'big' };
    expect(issues({ data: { totals: { from: 'plant', path: '/t' } }, presets: { big: { format: 'HH:mm' } }, parts: { a: stat, b: stat }, layout: { kind: 'grid', items: [['a', 6], ['b', 6]] } })).toEqual([
      expect.stringMatching(/^\/presets\/big\/format: "HH:mm" is not a format/),
    ]);
  });

  it('names the kinds there are for a kind that is not one, and asks what a kind shows', () => {
    const [unknown] = issues(canvas({ g: { as: 'timeline', of: 'equipment' } }));
    expect(unknown).toMatch(/^\/parts\/g\/as: unknown kind "timeline" — one of status-card, header, stat, /);
    expect(unknown).toContain('chart.gantt');
    expect(issues(canvas({ g: { as: 'chart.gantt', of: 'equipment' } }))).toEqual([]);
    // a gantt's `texture` names a field, like its other mapping; no other chart reads one
    expect(issues(canvas({ g: { as: 'chart.gantt', of: 'equipment', texture: 'status' } }))).toEqual([]);
    expect(issues(canvas({ g: { as: 'chart.bar', of: 'equipment', texture: 'status' } }))[0]).toMatch(/^\/parts\/g\/texture: "texture" is not an option — options of a chart\.bar:/);
    expect(issues(canvas({ m: { as: 'metric', of: 'totals' }, s: { as: 'status', of: 'equipment[PR-01]' } }))).toEqual([
      '/parts/m/as: a board writes "stat" for the widget library\'s "metric" — "as": "stat"',
      '/parts/s/as: a board writes "stat-list" for the widget library\'s "status" — "as": "stat-list"',
    ]);
    expect(issues(canvas({ s: { as: 'stat' } }))).toEqual(['/parts/s/of: a stat shows data — give "of": "<data>" or "<data>[<key>]"']);
    expect(issues(canvas({ h: { as: 'header', title: 'Plant' }, l: { as: 'legend', of: 'totals' } }))).toEqual(['/parts/l/of: a legend reads no data — leave "of" out']);
  });

  it("takes a kind's options — the board's own and its widget's — and names them for a key that is neither", () => {
    expect(issues(canvas({
      g: { as: 'gauge', of: 'totals', show: 'load', form: 'tank', max: 120 },
      l: { as: 'list', of: 'equipment', primary: 'name', max: 5, variant: 'tiles' },
      c: { as: 'chart.bar', of: 'equipment', x: 'name', y: 'load', horizontal: true },
      m: { as: 'marker', of: 'equipment[PR-01]', shape: 'ring' },
    }))).toEqual([]);
    expect(issues(canvas({ s: { as: 'stat', of: 'totals', show: 'load', colour: 'red' }, l: { as: 'label', title: 'Line 1', weight: 700 } }))).toEqual([
      '/parts/s/colour: "colour" is not an option — options of a stat: subtitle, trend, change, polarity, numerals, format',
      '/parts/l/weight: "weight" is not an option — options of a label: scale, ink, face',
    ]);
    // A part has no `where` — the data it reads is what a `where` narrows.
    expect(issues(canvas({ s: { as: 'stat', of: 'totals', show: 'load', where: { room: '704' } } }))).toEqual([
      '/parts/s/where: "where" narrows the list of a data, not a part — put it on the data ("data": { "<name>": { …, "where": { "<field>": "<value>" } } }) and let the part read that data',
    ]);
    // One setting, one name: the widget's word for an option the board reads itself is not an option of the kind.
    expect(issues(canvas({ l: { as: 'list', of: 'equipment', primary: 'name', maxItems: 5 } }))).toEqual([
      `/parts/l/maxItems: "maxItems" is the widget's name for it — a list writes "max"`,
    ]);
    expect(issues(canvas({
      a: { as: 'status-card', show: 'v', of: 'equipment[PR-01]', meter: 'load', note: 'Seal {{seal}}', subtitle: 'Line 1' },
      b: { as: 'status-card', show: 'v', of: 'equipment[PR-02]', meter: { field: 'load', min: 10, max: 5, form: 'dial', colour: 'red' } },
      c: { as: 'status-card', show: 'v', of: 'equipment[PR-03]', meter: 42 },
      // An end is a number, or — as a gauge's `max` is — the name of a field of the item (a capacity).
      d: { as: 'status-card', show: 'v', of: 'equipment[PR-04]', meter: { field: 'load', max: 'capacity' } },
      e: { as: 'status-card', show: 'v', of: 'equipment[PR-05]', meter: { field: 'load', min: true } },
      f: { as: 'status-card', show: 'v', of: 'equipment[PR-06]', meter: { field: 'load', min: 'floor', max: 'capacity' } },
      g: { as: 'status-card', show: 'v', of: 'equipment[PR-07]', meter: { field: 'load', min: 5, max: 'capacity' } },
      h: { as: 'status-card', show: 'v', of: 'equipment[PR-08]', meter: { field: 'load', max: '' } },
    }))).toEqual([
      '/parts/b/meter/colour: a meter is "<field>" or { "field": "<field>", "min"?, "max"?, "form"?: "bar" | "segments" | "ring" }',
      '/parts/b/meter/max: a meter’s max is above its min (10)',
      '/parts/b/meter/form: a meter’s form is "bar", "segments" or "ring"',
      '/parts/c/meter: a meter is "<field>" or { "field": "<field>", "min"?, "max"?, "form"?: "bar" | "segments" | "ring" }',
      '/parts/e/meter/min: "min" is a number, or the name of a field of what the part reads',
      '/parts/h/meter/max: "max" is a number, or the name of a field of what the part reads',
    ]);
    // A preset's key is the preset's mistake, said once however many parts use it.
    const board = { ...canvas({ a: { use: 'card', of: 'equipment[PR-01]' }, b: { use: 'card', of: 'equipment[PR-02]' } }), presets: { card: { as: 'status-card', show: 'v', glow: true } } };
    expect(issues(board)).toEqual(['/presets/card/glow: "glow" is not an option — options of a status-card: subtitle, meter, note, state, numerals, overflow, compact, frame']);
  });

  it('reports a wrong "of" once, not again in what reads through it', () => {
    const board = {
      ...canvas({ a: { as: 'element', element: 'tank', of: 'tanks[T1]', title: '{{name}}', bind: { level: 'level.tone' } } }),
      elements: { tank: { template: '<svg style="--l: {{level}}"></svg>', props: { level: 'number' } } },
    };
    expect(issues(board)).toEqual(['/parts/a/of: no data "tanks" — data: equipment, totals']);
  });

  it('reads {{field}} in a title of what the part reads, and {{key}} as its item', () => {
    expect(issues(canvas({ a: { as: 'status-card', show: 'v', of: 'equipment[PR-01]', title: '{{key}} · {{state}}' } }))).toEqual([]);
    expect(issues(canvas({ h: { as: 'header', title: 'Line {{line}}' }, a: { as: 'stat', show: 'v', of: 'totals', title: '{{ count + 1 }}' } }))).toEqual([
      '/parts/h/title: "{{line}}" reads a field, but this reads no data — give "of"',
      '/parts/a/title: "{{ count + 1 }}" — write {{field}} with a field name, or {{key}} for the item\'s key',
    ]);
  });

  it('advises on a number code with more than digits, thousands and %, which only an app that imports its reader draws', () => {
    const board = { ...canvas({}), data: { line: { from: 'plant', path: '/line', fields: { share: { format: '0.0%' }, load: { format: '#,##0.0' }, oee: { format: 'percent:1' }, cost: { format: '"$"#,##0' }, delta: { format: '0.0;[Red]-0.0' } } } } };
    expect(validateBoard(board).filter(i => i.at.startsWith('/data')).map(i => [i.at, i.hint])).toEqual([['/data/line/fields/cost/format', true], ['/data/line/fields/delta/format', true]]);
  });

  it('refuses a field to show on a part that reads no data', () => {
    expect(issues(canvas({ l: { as: 'label', show: 'note' } }))).toEqual([
      '/parts/l/show: "show" names a field, but this part reads no data — give "of": "<data>" or "<data>[<key>]", or write the words as its "title"',
    ]);
  });

  it('advises when the y fields of a chart are not written the same way and the part does not settle it', () => {
    const advice = (part: object) => validateBoard({
      data: { d: { from: 'plant', path: '/d', list: '/items', fields: { load: { unit: 'kW', digits: 1 }, temp: { unit: '°C', digits: 1 }, peak: { unit: 'kW' } } } },
      parts: { c: { as: 'chart.line', of: 'd', x: 't', ...part } },
      layout: { kind: 'grid', items: ['c'] },
    }).map(i => `${i.at}${i.hint ? '' : ' refused'}: ${i.message}`);
    expect(advice({ y: ['load', 'temp'] })).toEqual([expect.stringMatching(/^\/parts\/c\/y: "load", "temp" do not declare the same unit, .* give it "unit"/)]);
    expect(advice({ y: ['load', 'peak'] })).toEqual([expect.stringMatching(/the same format \(or digits\), .* give the part "yFormat"/)]);
    for (const settled of [{ y: 'load' }, { y: ['load', 'temp'], unit: 'kW' }, { y: ['load', 'temp'], series: [{}, { yAxisIndex: 1 }] }]) expect(advice(settled)).toEqual([]);
  });

  it('advises on a stack of one series, and not where a field splits the rows or several are named', () => {
    const at = (part: object) => validateBoard({
      data: { d: { from: 'plant', path: '/d', list: '/items' } },
      parts: { c: { as: 'chart.bar', of: 'd', x: 'month', stack: true, ...part } },
      layout: { kind: 'grid', items: ['c'] },
    }).map(i => `${i.at}${i.hint ? '' : ' refused'}`);
    expect(at({ y: 'sales' })).toEqual(['/parts/c/stack']);
    expect(at({ y: ['sales'] })).toEqual(['/parts/c/stack']);
    for (const fine of [{ y: 'sales', color: 'region' }, { y: ['sales', 'cost'] }, { y: 'sales', stack: false }]) expect(at(fine)).toEqual([]);
  });

  it('advises leaving out a % unit on a field the percent format writes — the value would show the sign twice', () => {
    const board = { ...canvas({}), data: { line: { from: 'plant', path: '/line', fields: { oee: { format: 'percent', unit: '%' }, load: { format: 'number:1', unit: '%' } } } } };
    expect(validateBoard(board).filter(i => i.hint).map(i => `${i.at}: ${i.message}`)).toEqual([
      '/data/line/fields/oee/unit: "percent" writes the % sign itself — the value shows it twice; leave "unit" out',
    ]);
    expect(issues(board)).toEqual([]);
  });

  it('checks what a field means: a state names statuses, names take the same two forms', () => {
    const board = {
      ...canvas({}),
      statuses: { running: { tone: 'ok' } },
      data: {
        pumps: {
          from: 'plant', path: '/pumps', list: '/value', key: 'id',
          fields: {
            state: { state: { run: 'running', trip: 'alarm', '*': 'stopped' } },
            temp: { state: [60, 'ok', 80, 'alarm'], digits: 1.5 },
            level: { state: ['ok', 80, 'warn', 70, 'alarm'], names: ['low', 30, 'mid', 70, 'high'] },
            weather: { names: { '1': '맑음', '*': '흐림' }, at: 'sky' },
          },
        },
      },
    };
    expect(issues(board)).toEqual([
      '/data/pumps/fields/state/state/*: no status "stopped" — declare it under /statuses (running) or use a tone',
      '/data/pumps/fields/temp/digits: "digits" is a whole number of decimal places',
      '/data/pumps/fields/temp/state: bands start with the word below the first number — ["ok", 60, "warn"], not [60, "ok", …]',
      '/data/pumps/fields/level/state/3: the numbers of bands go up',
      '/data/pumps/fields/weather/at: "at" is where the value lives in an item, starting with "/"',
    ]);
  });

  it('takes an empty name — a value shown with no words — but not an empty status', () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const problems = (fields: unknown) => validateBoard({ ...base, data: { d: { from: 'x', path: '/x', fields } } } as never).filter(i => !i.hint && i.at.startsWith('/data/d/fields')).map(i => `${i.at}: ${i.message}`);
    expect(problems({ mode: { names: { run: '', '*': 'Stopped' } } })).toEqual([]);
    expect(problems({ mode: { names: { run: 3 } } })).toEqual(['/data/d/fields/mode/names/run: a name is a word, or "" for no words']);
    expect(problems({ mode: { state: { run: '' } } })).toEqual(['/data/d/fields/mode/state/run: a state maps to a status name (a string) — a map is { "<value>": "<status>", "*": "<status>" }; when the value already is a status name, write "state": "raw"']);
  });

  it("checks the titles of a skin: plain, band or tab", () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const at = (titles: unknown) => validateBoard({ ...base, board: { skin: { titles } } } as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
    for (const ok of ['plain', 'band', 'tab']) expect(at(ok), ok).toEqual([]);
    expect(at('ribbon')).toEqual(['/board/skin/titles: a title is drawn plain · band · tab']);
  });

  it("refuses a band or a tab title on a transparent paper — it is written in the paper's colour, and would have none", () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const at = (titles: unknown, paper: string) => validateBoard({ ...base, board: { skin: { titles, palette: { paper, ink: '#111', muted: '#555', rule: '#999' } } } } as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
    for (const titles of ['band', 'tab']) expect(at(titles, ' Transparent ')).toEqual([expect.stringContaining(`/board/skin/titles: a "${titles}" title is written in the paper's colour`)]);
    // plain titles do not need a paper, and a band on an opaque paper is as before
    expect(at('plain', 'transparent')).toEqual([]);
    expect(at('band', '#fff')).toEqual([]);
  });

  it("lets a part a widget draws name its own frame and title style — and no part the board draws itself", () => {
    const at = (part: Record<string, unknown>) => validateBoard(canvas({ p: part }, { kind: 'canvas', size: [100, 100], place: { p: [0, 0, 50, 50] } }) as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
    expect(at({ as: 'header', title: 'T', frame: 'block', titles: 'tab' })).toEqual([]);
    expect(at({ as: 'chart.line', of: 'equipment', x: 'id', y: 'flow', frame: 'none', titles: 'plain' })).toEqual([]);
    expect(at({ as: 'header', title: 'T', frame: 'frilly' })).toEqual(['/parts/p/frame: "frilly" is not a frame of a header — card · glass · flat · glow · plate · ticket · postage · tape · bevel · well · block · double · none']);
    expect(at({ as: 'header', title: 'T', titles: 'ribbon' })).toEqual(['/parts/p/titles: "ribbon" is not a titles of a header — plain · band · tab']);
    expect(at({ as: 'legend', frame: 'block' })).toEqual([expect.stringContaining('/parts/p/frame: "frame" is not an option')]);
    expect(at({ as: 'label', title: 'T', titles: 'band' })).toEqual([expect.stringContaining('/parts/p/titles: "titles" is not an option')]);
  });

  it("lets a box or a path be filled in its own tone with no state, and an outline of width 0 only when it is filled", () => {
    const at = (shape: Record<string, unknown>) => validateBoard(canvas({}, { kind: 'canvas', size: [100, 100], place: {}, shapes: { z: shape } }) as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
    expect(at({ box: [0, 0, 50, 50], tone: 'warn', fill: 'tone' })).toEqual([]);
    expect(at({ box: [0, 0, 50, 50], tone: 'warn', fill: 'hatch', width: 0 })).toEqual([]);
    expect(at({ path: 'M0 0 L50 0 L50 50 Z', tone: 'ok', fill: 'tone', width: 0 })).toEqual([]);
    // no fill, no outline: nothing to draw; a line has no inside
    expect(at({ box: [0, 0, 50, 50], width: 0 })).toEqual([expect.stringContaining("/layout/shapes/z/width: a shape's width is a number above 0")]);
    expect(at({ line: [[0, 0], [5, 5]], width: 0, tone: 'ok' })).toEqual([expect.stringContaining('/layout/shapes/z/width')]);
    expect(at({ line: [[0, 0], [5, 5]], fill: 'tone' })).toEqual([expect.stringContaining('/layout/shapes/z/fill: "fill" is the inside of a box or a path')]);
    // reading a state still takes a `show`, and a word other than tone · hatch is no fill
    expect(at({ box: [0, 0, 50, 50], of: 'equipment[PR-01]', fill: 'tone' })).toEqual([expect.stringContaining('/layout/shapes/z/show')]);
    expect(at({ box: [0, 0, 50, 50], fill: 'stripes' })).toEqual([expect.stringContaining('/layout/shapes/z/fill: "fill" is how the inside')]);
  });

  it('checks the numerals of a skin: a scale word and a weight from 100 to 900, nothing else', () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const at = (numerals: unknown) => validateBoard({ ...base, board: { skin: { numerals } } } as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
    expect(at({ scale: 'large', weight: 300 })).toEqual([]);
    expect(at({})).toEqual([]);
    expect(at('large')).toEqual(['/board/skin/numerals: numerals is an object — { "scale": "large", "weight": 300 }: how large and how heavy the big figures are']);
    expect(at({ size: 40 })).toEqual([`/board/skin/numerals/size: numerals has no "size" — it has scale (${SCALES}), weight (100–900) and face (plain · mono)`]);
    expect(at({ scale: 'huge' })).toEqual([`/board/skin/numerals/scale: a scale is ${SCALES}`]);
    expect(at({ weight: 250.5 })).toEqual(['/board/skin/numerals/weight: a weight is a whole number from 100 (thin) to 900 (black)']);
    expect(at({ weight: 'bold' })).toEqual(['/board/skin/numerals/weight: a weight is a whole number from 100 (thin) to 900 (black)']);
    expect(at({ face: 'mono' })).toEqual([]);
    expect(at({ face: 'plain', scale: 'large' })).toEqual([]);
    expect(at({ face: 'serif' })).toEqual(["/board/skin/numerals/face: a face is plain · mono — the body's font, or the skin's mono (digits of one width)"]);
  });

  it('says a radius changes nothing under a frame with square corners, and nothing of one under a frame that rounds', () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const hints = (skin: unknown) => validateBoard({ ...base, board: { skin } } as never).filter(i => i.hint).map(i => `${i.at}: ${i.message}`);
    for (const frame of ['bevel', 'well', 'block', 'double']) {
      expect(hints({ frame, radius: 12 })).toEqual([`/board/skin/radius: a "${frame}" frame has square corners — the radius changes nothing under it; use another frame, or leave the radius out`]);
    }
    expect(hints({ frame: 'card', radius: 12 })).toEqual([]);
    expect(hints({ frame: 'bevel' })).toEqual([]);
    expect(hints({ frame: 'bevel', radius: 0 })).toEqual([]);
  });

  it('holds a chart\'s list settings to what the chart reads — a list, and the fields each item takes', () => {
    const chart = (extra: Record<string, unknown>) => issues(canvas({ c: { as: 'chart.line', of: 'equipment', x: 'id', y: 'flow', ...extra } }));
    // an ECharts-shaped reference line: the chart drops every one of these words without a sign
    expect(chart({ referenceLines: [{ yAxis: 20, lineStyle: { type: 'dashed' }, label: { formatter: '20' } }] })).toEqual([
      '/parts/c/referenceLines/0/yAxis: "yAxis" is not a field of an item of "referenceLines" — it takes axis, value, label, color, style',
      '/parts/c/referenceLines/0/lineStyle: "lineStyle" is not a field of an item of "referenceLines" — it takes axis, value, label, color, style',
      '/parts/c/referenceLines/0/label: "label" should be a text, not {"formatter":"20"}',
    ]);
    // an object where the list goes stops the chart, and an item that is not an object, and a value of the wrong kind
    expect(chart({ referenceLines: { y: [{ value: 20 }] } })).toEqual(['/parts/c/referenceLines: "referenceLines" is a list of objects, one per item — [{ axis, value, label, color, style }, …]']);
    expect(chart({ referenceLines: [20] })).toEqual(['/parts/c/referenceLines/0: an item of "referenceLines" is an object — { axis, value, label, color, style }']);
    expect(chart({ referenceLines: [{ value: 20, axis: 'z', style: 'wavy' }] })).toEqual([
      '/parts/c/referenceLines/0/axis: "axis" should be one of "x", "y", not "z"',
      '/parts/c/referenceLines/0/style: "style" should be one of "solid", "dashed", "dotted", not "wavy"',
    ]);
    // what a reference line takes is taken; a series' line style is a word or an object
    expect(chart({ referenceLines: [{ value: 20, label: 'Target', axis: 'y', color: '#c00', style: 'dashed' }, { value: '2026-04-06', axis: 'x' }] })).toEqual([]);
    expect(chart({ series: [{ lineStyle: 'dotted' }, { lineStyle: { type: 'dashed' }, yAxisIndex: 1 }] })).toEqual([]);
    expect(chart({ series: [{ lineStyle: 'dash', symbol: 3 }] })).toEqual([
      '/parts/c/series/0/lineStyle: "lineStyle" should be one of "solid", "dashed", "dotted" or an object, not "dash"',
      '/parts/c/series/0/symbol: "symbol" should be a text, not 3',
    ]);
  });

  it('refuses a template where an option names a field — "{{key}}" draws no row, the name of the field does', () => {
    const entry = { from: 'plant', path: '/plant/pumps', list: '/value', key: 'id' };
    const refused = (parts: Record<string, unknown>, data: Record<string, unknown> = { pumps: entry }) => issues({ data, parts, layout: { kind: 'canvas', size: [400, 300], place: Object.fromEntries(Object.keys(parts).map((id, i) => [id, [0, i * 100, 200, 90]])) } });
    expect(refused({ b: { as: 'bar-list', of: 'pumps', label: '{{key}}', value: 'flow' } })).toEqual(['/parts/b/label: "{{key}}" is a template, not a field — "label" names a field of each item: write "id", without the braces (the items of "pumps" are named by their "id" field)']);
    expect(refused({ l: { as: 'list', of: 'pumps', primary: '{{name}}' } })).toEqual(['/parts/l/primary: "{{name}}" is a template, not a field — "primary" names a field of each item: write "name", without the braces']);
    // a name is taken, and a title may be a template
    expect(refused({ b: { as: 'bar-list', of: 'pumps', label: 'id', value: 'flow', title: '{{id}} flow' } })).toEqual([]);
  });

  it('says "key" is not a field where an option names one — and names the field that names the items', () => {
    const entry = { from: 'plant', path: '/plant/pumps', list: '/value', key: 'id' };
    const hints = (parts: Record<string, unknown>, data = { pumps: entry }) => validateBoard({ data, parts, layout: { kind: 'canvas', size: [400, 300], place: Object.fromEntries(Object.keys(parts).map((id, i) => [id, [10, 10 + i * 80, 150, 70]])) } } as never).filter(i => i.hint).map(i => `${i.at}: ${i.message}`);
    expect(hints({ b: { as: 'bar-list', show: 'v', of: 'pumps', label: 'key', value: 'flow' } })).toEqual(['/parts/b/label: "key" is not a field — "label" names a field of each item, and the items of "pumps" are named by their "id" field: write "id"']);
    expect(hints({ l: { as: 'list', of: 'pumps', primary: 'key' } })).toEqual(['/parts/l/primary: "key" is not a field — "primary" names a field of each item, and the items of "pumps" are named by their "id" field: write "id"']);
    // an item that has a field called key is read; an entry with no key named has nothing to point at
    expect(hints({ b: { as: 'bar-list', show: 'v', of: 'pumps', label: 'key', value: 'flow' } }, { pumps: { ...entry, fields: { key: { label: 'Key' } } } } as never)).toEqual([]);
    expect(hints({ b: { as: 'bar-list', show: 'v', of: 'pumps', label: 'key', value: 'flow' } }, { pumps: { from: 'plant', path: '/plant/pumps', list: '/value' } } as never)).toEqual([]);
  });

  it('takes `header` on a table — the rows alone, the headers kept for a screen reader — and says what a table takes', () => {
    expect(issues(canvas({ t: { as: 'table', of: 'totals', header: false } }))).toEqual([]);
    expect(issues(canvas({ t: { as: 'table', of: 'totals', heading: false } }))[0]).toContain('is not an option — options of a table: subtitle, state, pageSize, compact, searchable, sortable, interactive, maxItems, header');
  });

  it('checks the numerals of a stat list as it does those of a list', () => {
    expect(issues(canvas({ k: { as: 'stat-list', of: 'totals', show: ['load'], numerals: { scale: 'large', face: 'mono' } } }))).toEqual([]);
    expect(issues(canvas({ k: { as: 'stat-list', of: 'totals', show: ['load'], numerals: { scale: 'huge' } } }))).toEqual([`/parts/k/numerals/scale: a scale is ${SCALES}`]);
  });

  it('says which "size" is meant: [width, height] is a box, how large a heading or a text is, is "scale"', () => {
    expect(issues(canvas({
      h: { as: 'header', title: 'Plant', size: 'large' },
      l: { as: 'label', title: 'Unit', size: 'small' },
    }))).toEqual([
      `/parts/h/size: "size" is [width, height]; how large a heading is, is "scale" — ${SCALES}`,
      `/parts/l/size: "size" is [width, height]; how large a text is, is "scale" — ${SCALES}`,
    ]);
    const parts = { card: { as: 'status-card', show: ['state'] } };
    expect(issues({ data, parts: { pumps: { as: 'group', each: 'equipment', parts, place: { card: [0, 0] }, size: 'large' } }, layout: { kind: 'grid', items: ['pumps'] } })).toEqual([
      '/parts/pumps/size: "size" of a group is [width, height] — how large a heading or a text is, is "scale" on a header or a label',
    ]);
  });

  it('checks the styling words of a part: a size, an ink, a face, a kicker ink, and numerals — words, never pixels or colour codes', () => {
    expect(issues(canvas({
      h: { as: 'header', title: 'Plant', scale: 'xlarge', kickerInk: 'accent' },
      l: { as: 'label', title: 'Unit', scale: 'small', ink: 'muted', face: 'pill' },
      s: { as: 'stat', of: 'totals', show: 'load', numerals: { scale: 'large', weight: 300 } },
      w: { as: 'list', of: 'equipment', primary: 'name', numerals: { weight: 200 } },
      c: { as: 'status-card', of: 'equipment[PR-01]', show: 'load', numerals: { scale: 'small' } },
    }))).toEqual([]);
    expect(issues(canvas({
      h: { as: 'header', title: 'Plant', scale: 40, kickerInk: 'text' },
      l: { as: 'label', title: 'Unit', ink: '#f00', face: 'outline' },
      s: { as: 'stat', of: 'totals', show: 'load', numerals: 'big' },
      w: { as: 'list', of: 'equipment', primary: 'name', numerals: { scale: 'huge', size: 3 } },
    }))).toEqual([
      `/parts/h/scale: "scale" is how large the heading is — ${SCALES}`,
      "/parts/h/kickerInk: \"kickerInk\" is the colour of the line above the heading — muted · accent (the board's accent colour)",
      "/parts/l/ink: \"ink\" is the colour of the text — text · muted · accent (the board's accent colour); a status colours it over this",
      '/parts/l/face: "face" is the surface under the text — plain · pill',
      '/parts/s/numerals: numerals is an object — { "scale": "large", "weight": 300 }: how large and how heavy the headline figure are',
      `/parts/w/numerals/size: numerals has no "size" — it has scale (${SCALES}), weight (100–900) and face (plain · mono)`,
      `/parts/w/numerals/scale: a scale is ${SCALES}`,
    ]);
  });

  it('says as a hint that a part’s title style is not drawn on a kind that draws its own title', () => {
    const hints = (parts: Record<string, unknown>, more: Record<string, unknown> = {}) =>
      validateBoard({ ...canvas(parts), ...more } as never).filter(i => i.hint).map(i => i.at);
    const part = (as: string, extra: Record<string, unknown> = {}) => ({ as, of: 'totals', show: 'count', ...extra });
    expect(hints({ a: part('stat', { titles: 'band' }), b: part('status-card', { titles: 'tab' }), c: part('gauge', { titles: 'band' }), d: part('header', { titles: 'band' }) }))
      .toEqual(['/parts/a/titles', '/parts/b/titles', '/parts/c/titles', '/parts/d/titles']);
    // where the host draws the title the band is drawn, and `plain` is nothing to say
    expect(hints({ a: part('stat-list', { titles: 'band' }), b: part('table', { titles: 'tab' }), c: part('stat', { titles: 'plain' }) })).toEqual([]);
    // a preset's `titles` is said once, at the preset, however many parts use it
    expect(hints({ a: { use: 'tabbed', of: 'totals', show: 'count' }, b: { use: 'tabbed', of: 'totals', show: 'count' } }, { presets: { tabbed: { as: 'status-card', titles: 'tab' } } })).toEqual(['/presets/tabbed/titles']);
  });

  it('says as a hint that a kind that draws a state by its colour only is not drawing the emphasis of a status it shows — and keeps quiet where the emphasis is drawn', () => {
    const board = (parts: Record<string, unknown>, emphasis: string) => ({
      ...canvas(parts),
      statuses: { running: { tone: 'ok' }, tripped: { tone: 'alarm', ...(emphasis ? { emphasis } : {}) } },
      data: { ...data, equipment: { ...data.equipment, fields: { state: { state: { run: 'running', trip: 'tripped' } }, load: {} } } },
    });
    const hints = (parts: Record<string, unknown>, emphasis = 'invert') => validateBoard(board(parts, emphasis) as never).filter(i => i.hint).map(i => i.at);
    const part = (as: string, extra: Record<string, unknown> = {}) => ({ as, of: 'equipment[PR-01]', show: 'state', ...extra });
    // a stat-list, a gauge, a list and a bar list show the colour; so does a header that names the field as its state
    expect(hints({ a: part('stat-list', { show: ['state', 'load'] }), b: part('gauge'), c: { as: 'list', of: 'equipment', show: 'state' }, d: { as: 'bar-list', of: 'equipment', value: 'state' } }))
      .toEqual(['/parts/a/show', '/parts/b/show', '/parts/c/show', '/parts/d/value']);
    // where the emphasis is drawn, there is nothing to say; so for a status with none, and for a field with no state
    expect(hints({ a: part('stat'), b: part('status-card'), c: { as: 'table', of: 'equipment', show: ['state'], state: 'state' }, d: { as: 'status-grid', of: 'equipment', state: 'state' } })).toEqual([]);
    // a table draws the emphasis on a row (its `state`), and a column's state in the cells by colour only
    expect(hints({ a: { as: 'table', of: 'equipment', show: ['state', 'load'] } })).toEqual(['/parts/a/show']);
    expect(hints({ a: { as: 'table', of: 'equipment', show: ['load'], state: 'state' } })).toEqual([]);
    expect(hints({ a: part('stat-list', { show: ['state'] }) }, '')).toEqual([]);
    expect(hints({ a: part('stat-list', { show: ['load'] }) })).toEqual([]);
  });

  it('says as a hint that a marker that draws a symbol has no side for its words — and keeps quiet for the others', () => {
    const hints = (parts: Record<string, unknown>) => validateBoard(canvas(parts) as never).filter(i => i.hint).map(i => i.at);
    expect(hints({ a: { as: 'marker', each: 'equipment', title: '{{key}}', show: 'state', symbol: '{{shape}}', labelAt: 'below' } })).toEqual(['/parts/a/labelAt']);
    expect(hints({ a: { as: 'marker', each: 'equipment', title: '{{key}}', show: 'state', symbol: '{{shape}}' }, b: { as: 'marker', each: 'equipment', title: '{{key}}', show: 'state', labelAt: 'below' } })).toEqual([]);
  });

  it('says as a hint that a palette’s paper changes nothing where the board draws no frame — and keeps quiet where anything reads it', () => {
    const hints = (extra: Record<string, unknown>, skin: Record<string, unknown> = {}, parts: Record<string, unknown> = { a: { as: 'stat', of: 'totals', show: 'count' } }) =>
      validateBoard({ ...canvas(parts), board: { skin: { palette: { paper: '#fff8e8' }, ...skin } }, ...extra } as never).filter(i => i.hint).map(i => i.at);
    expect(hints({})).toEqual(['/board/skin/palette/paper']);
    // a frame of the skin, of one part (or one in a group), a title that is written in the paper, an element or a symbol, a background picture
    expect(hints({}, { frame: 'plate' })).toEqual([]);
    expect(hints({}, {}, { a: { as: 'stat', of: 'totals', show: 'count', frame: 'ticket' } })).toEqual([]);
    expect(hints({}, {}, { g: { as: 'group', size: [10, 10], parts: { a: { as: 'stat', of: 'totals', show: 'count', frame: 'ticket' } }, place: {} } })).toEqual([]);
    expect(hints({}, { titles: 'band' })).toEqual([]);
    expect(hints({ symbols: { s: { paths: [] } } })).toEqual([]);
    // no paper, no hint; a part that turns the frame off does not count as a frame
    expect(validateBoard(canvas({ a: { as: 'stat', of: 'totals', show: 'count' } }) as never).filter(i => i.hint)).toEqual([]);
    expect(hints({}, {}, { a: { as: 'stat', of: 'totals', show: 'count', frame: 'none' } })).toEqual(['/board/skin/palette/paper']);
  });

  it("tells a chart's max / min where the end of its value axis is set", () => {
    const parts = (as: string, extra: Record<string, unknown> = {}) => canvas({ c: { as, of: 'equipment', x: 'name', y: 'load', max: 100, ...extra } });
    for (const as of ['chart.bar', 'chart.line', 'chart.area']) {
      const [issue] = issues(parts(as));
      expect(issue, as).toContain(`/parts/c/max: "max" is not an option — the end of a ${as}'s value axis is set through "echarts": { "yAxis": { "max": … } } ("xAxis" for a horizontal bar); options of a ${as}: x, y,`);
    }
    expect(issues(canvas({ c: { as: 'chart.bar', of: 'equipment', x: 'name', y: 'load', min: 0 } }))[0]).toContain('"yAxis": { "min": … }');
    // a chart kind without a value axis of that kind, and a kind that does take `max`, are not told
    expect(issues(canvas({ c: { as: 'chart.pie', of: 'equipment', label: 'name', value: 'load', max: 100 } }))[0]).toBe('/parts/c/max: "max" is not an option — options of a chart.pie: label, value, subtitle, donut, colors, legend, animate, showLabel, viewAsTable, echarts');
    // a field word the chart does not read is said, with what it does read — a pie names its slices by `label`, not `name`
    expect(issues(canvas({ c: { as: 'chart.pie', of: 'equipment', name: 'name', value: 'load' } }))[0]).toBe('/parts/c/name: "name" is not an option — options of a chart.pie: label, value, subtitle, donut, colors, legend, animate, showLabel, viewAsTable, echarts');
    expect(issues(canvas({ g: { as: 'gauge', of: 'totals', show: 'load', max: 120 } }))).toEqual([]);
  });

  it('holds the labelAt of a marker to the four sides of its point', () => {
    const issuesOf = (labelAt: unknown) => validateBoard(canvas({ m: { as: 'marker', of: 'totals', labelAt } }, { kind: 'canvas', size: [100, 100], place: { m: [0, 0, 50, 20] } }) as never).filter(i => i.at.endsWith('/labelAt')).map(i => i.at);
    expect(issuesOf('below')).toEqual([]);
    expect(issuesOf('middle')).toEqual(['/parts/m/labelAt']);
  });

  it('holds the shape of a marker to the shapes it draws, as its labelAt is held to its sides', () => {
    const issuesOf = (shape: unknown) => validateBoard(canvas({ m: { as: 'marker', of: 'totals', shape } }, { kind: 'canvas', size: [100, 100], place: { m: [0, 0, 50, 20] } }) as never).filter(i => i.at.endsWith('/shape')).map(i => i.at);
    for (const shape of ['dot', 'pin', 'ring']) expect(issuesOf(shape)).toEqual([]);
    expect(issuesOf('square')).toEqual(['/parts/m/shape']);
    expect(issuesOf(3)).toEqual(['/parts/m/shape']);
  });

  it('holds the palette backdrop to a colour, as every palette colour is', () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const at = (skin: unknown) => validateBoard({ ...base, board: { skin } } as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message.slice(0, 32)}`);
    expect(at({ palette: { backdrop: 'linear-gradient(red, blue)' } })).toEqual(['/board/skin/palette/backdrop: a palette colour is a colour — a']);
    expect(at({ palette: { backdrop: 'url(https://example.test/p.gif)' } })).toEqual(['/board/skin/palette/backdrop: a palette colour is a colour — a']);
    expect(at({ palette: { backdrop: '#f2f0eb' } })).toEqual([]);
  });

  it('holds a skin to colours, font names and a radius — nothing the widgets\' CSS would read as a url or a rule', () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const at = (skin: unknown) => validateBoard({ ...base, board: { skin } } as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message.slice(0, 32)}`);
    expect(at({ palette: { paper: '#fff', ink: 'rgb(10 20 30)', muted: 'hsl(210, 10%, 40%)', rule: 'gray', ground: 'transparent', backdrop: '#f2f0eb' }, font: 'Georgia, serif', display: '"Noto Sans KR", sans-serif', mono: 'monospace', radius: 0 })).toEqual([]);
    expect(at({ palette: { paper: 'url(https://example.test/p.gif)', ink: 'red;background:url(x)', rule: 'var(--x)', muted: 'none' } })).toEqual([
      '/board/skin/palette/paper: a palette colour is a colour — a',
      '/board/skin/palette/ink: a palette colour is a colour — a',
      '/board/skin/palette/muted: a palette colour is a colour — a',
      '/board/skin/palette/rule: a palette colour is a colour — a',
    ]);
    expect(at({ font: 'x;y', display: 'url(https://example.test/f.woff)', mono: '{}' })).toEqual([
      '/board/skin/font: a font is family names separated',
      '/board/skin/display: a font is family names separated',
      '/board/skin/mono: a font is family names separated',
    ]);
    expect(at({ radius: -1 })).toEqual(['/board/skin/radius: a radius is a number of pixels, ']);
    expect(at({ radius: '4px' })).toEqual(['/board/skin/radius: a radius is a number of pixels, ']);
  });

  it('says a skin is an object, with the keys it has — a frame name written as the skin is not a skin the board looks different with', () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const at = (skin: unknown) => validateBoard({ ...base, board: { skin } } as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
    expect(at('ticket')).toEqual(['/board/skin: a skin is an object — { "palette": { "paper", "ink", "muted", "rule" }, "font", "frame", "radius", "shadow" } — a frame name goes in "frame": { "frame": "ticket" }']);
    expect(at('chalkboard')[0]).toMatch(/^\/board\/skin: a skin is an object — .*"shadow" }$/);
    expect(at(['flat'])).toHaveLength(1);
    expect(at(null)).toHaveLength(1);
    expect(at({ frame: 'ticket', background: '#123', colors: {} })).toEqual([
      '/board/skin/background: a skin has no "background" — it has font, display, mono, palette, frame, radius, shadow, titles, density, numerals, looks',
      '/board/skin/colors: a skin has no "colors" — it has font, display, mono, palette, frame, radius, shadow, titles, density, numerals, looks',
    ]);
    expect(at({ palette: 'dark' })).toEqual(['/board/skin/palette: a palette is an object — { "paper", "ink", "muted", "rule" }, each a colour']);
    expect(at({ palette: { bg: '#111', text: '#eee', paper: '#111' } })).toEqual([
      `/board/skin/palette/bg: a palette has no "bg" — it has paper, ink, muted, rule, ground, backdrop, ok, info, watch, warn, alarm, off, idle, past, now, next: paper is a framed part's fill, ink the text on it, muted the quieter text, rule the lines, backdrop the board's own background, a tone's name that tone's colour`,
      `/board/skin/palette/text: a palette has no "text" — it has paper, ink, muted, rule, ground, backdrop, ok, info, watch, warn, alarm, off, idle, past, now, next: paper is a framed part's fill, ink the text on it, muted the quieter text, rule the lines, backdrop the board's own background, a tone's name that tone's colour`,
    ]);
    expect(at({ frame: 'ticket', palette: { paper: '#111', ink: '#eee', muted: '#999', rule: '#333' }, font: 'Georgia, serif', radius: 4, shadow: 'soft', density: 'compact' })).toEqual([]);
    expect(at(undefined)).toEqual([]);
  });

  it('checks shapes and the look', () => {
    const board = {
      ...canvas({}, {
        shapes: {
          zone: { box: [0, 0, 100, 60], label: 'Zone A', tone: 'accent' },
          pipe: { line: [[0, 0], [100, 50]] },
          bad: { line: [[0, 0]] },
          rel: { path: 'm 0 0 l 10 10' },
          two: { box: [0, 0, 1, 1], text: 'x', at: [0, 0] },
          note: { text: 'here' },
        },
      }),
      board: { theme: 'dim', skin: { frame: 'stamp', density: 'compact' } },
    };
    expect(issues(board)).toEqual([
      '/board/theme: a theme is "light" or "dark"',
      '/board/skin/frame: "stamp" is not a frame — use card · glass · flat · glow · plate · ticket · postage · tape · bevel · well · block · double',
      '/layout/shapes/bad/line: a line is two or more [x, y] points',
      '/layout/shapes/rel/path: a path uses absolute M · L · C · Q · Z and numbers only',
      '/layout/shapes/two: a shape is one of a "box", a "text" with "at", a "line" or a "path"',
      '/layout/shapes/note/at: a text needs "at": [x, y]',
    ]);
  });

  it("checks the board's elements and the parts that draw them", () => {
    const elements = {
      tank: { template: '<svg><rect style="--l: {{level}}"/></svg><b>{{name}}</b><i class="{{state}}"></i>', props: { level: 'number', name: 'string', state: 'string' } },
      bad: { template: '<b>{{ level * 2 }}</b>', props: { level: 'float' } },
    };
    const board = {
      ...canvas({
        t: { as: 'element', element: 'tank', of: 'equipment[PR-01]', props: { name: 'T1' }, bind: { level: 'state', state: 'state.tone' } },
        u: { as: 'element', element: 'tank', of: 'totals', props: { colour: 'red' }, bind: { level: 'count.status', zz: 'count' } },
        v: { as: 'element', element: 'pump' },
      }),
      elements,
    };
    expect(issues(board)).toEqual([
      '/elements/bad/props/level: "float" is not a prop type — number · string · boolean · list · object',
      '/elements/bad/template: "{{ level * 2 }}" — a hole is a prop this element declares (level); compute with CSS calc() on a prop, not inside the braces',
      '/parts/u/props/colour: "tank" has no prop "colour" — props: level, name, state',
      '/parts/u/bind/level: "count" has no "state" in /data/totals/fields — its status needs one: "fields": { "count": { "state": { "<value>": "<status>" } } } ("raw" when its values already are status names)',
      '/parts/u/bind/zz: "tank" has no prop "zz" — props: level, name, state',
      '/parts/v/element: no element "pump" — elements: tank, bad; define it under "elements": { "pump": { "template": "<div>{{text}}</div>", "props": { "text": "string" } } } — in the same patch as the part, since a refused patch leaves nothing behind',
    ]);
    // Inside a list's section a hole names a field of its item; still nothing is computed there.
    const listed = {
      gates: { template: '{{#gates}}<li style="--l: {{load}}">{{name}} {{inbound | grouped:0}}</li>{{/gates}}{{^gates}}none{{/gates}}<b>{{title}}</b>', props: { gates: 'list', title: 'string' } },
      sums: { template: '{{#rows}}<i>{{ a + b }}</i>{{/rows}}{{count}}', props: { rows: 'list' } },
    };
    expect(issues({ ...canvas({}), elements: listed })).toEqual([
      '/elements/sums/template: "{{ a + b }}" — a hole is a prop this element declares (rows); compute with CSS calc() on a prop, not inside the braces',
      "/elements/sums/template: \"{{count}}\" — \"count\" is not a prop this element declares (rows); declare it in \"props\" (\"count\": \"string\" | \"number\" | \"boolean\" | \"list\" | \"object\") and give it a value with the part's \"bind\"",
    ]);
    expect(issues({ ...canvas({}), symbols: { L1: { path: 'M0 0h1v1z' }, pump: { markup: '<path/>' } } })).toEqual([
      `/symbols/L1: a symbol's name is lowercase letters, digits and "-", starting with a letter, at most 40 — not "L1"`,
      '/symbols/pump/path: a symbol is { "viewBox"?, "path": "M … Z" } — an SVG path in its own coordinates',
      '/symbols/pump/markup: "markup" has no place here — it would be kept but never drawn; this holds viewBox, path',
    ]);
    expect(issues({ ...canvas({}), elements: { 'u-board-dial': { template: '<svg/>' }, Dial: { template: '<svg/>' } } })).toEqual([
      `/elements/u-board-dial: "u-board-" names U-Board's own drawings — name "u-board-dial" otherwise`,
      `/elements/Dial: an element's name is lowercase letters, digits and "-", starting with a letter, at most 40 — not "Dial"`,
    ]);
  });

  it('holds an element’s markup and CSS, and a symbol’s path, to what the renderer draws — refused with where', () => {
    const elements = {
      ok: { template: '<svg viewBox="0 0 10 10"><use href="#pump"/><rect width="{{w}}" height="2"/></svg>', style: '.a{fill:var(--u-widget-primary)}', props: { w: 'number' } },
      bad: { template: '<div onclick="go()"><script>x()</script><img src="https://evil.example.com/a.png"></div>', style: '.a{background:url(https://evil.example.com/b.png)}' },
      open: { template: '<b>{{#rows}}</b>', props: { rows: 'list' } },
    };
    const found = issues({ ...canvas({}), symbols: { pump: { path: 'M0 0 h10 v10 z', viewBox: '0 0 10 10' } }, elements });
    expect(found.filter(f => f.startsWith('/elements/ok'))).toEqual([]);
    const bad = found.filter(f => f.startsWith('/elements/bad/template'));
    expect(bad.some(f => /onclick/.test(f))).toBe(true);
    expect(bad.some(f => /script/.test(f))).toBe(true);
    expect(bad.some(f => /evil\.example\.com/.test(f))).toBe(true);
    expect(found.some(f => f.startsWith('/elements/bad/style:') && /evil\.example\.com/.test(f))).toBe(true);
    expect(found.some(f => f.startsWith('/elements/open/template:'))).toBe(true);
    // A path is path data and a viewBox four numbers: nothing that closes the attribute a symbol is drawn into.
    expect(issues({ ...canvas({}), symbols: { a: { path: 'M0 0" onload="x' }, b: { path: 'M0 0z', viewBox: '0 0 big' } } })).toEqual([
      '/symbols/a/path: a symbol’s path is SVG path data — commands (M L H V C S Q T A Z), numbers and separators only',
      '/symbols/b/viewBox: a viewBox is four numbers — "0 0 24 24"',
    ]);
  });

  it('holds what the renderer would choke on or drop unseen: the accent, a background, an origin, a symbol a template uses, an open hole', () => {
    const at = (b: Record<string, unknown>) => issues({ ...canvas({}), ...b });
    expect(at({ board: { accent: '#1f6feb' } })).toEqual([]);
    expect(at({ board: { accent: 5 } })[0]).toMatch(/^\/board\/accent: an accent is a colour — a hex colour/);
    expect(at({ board: { accent: 'url(https://x.example.com/a.png)' } })[0]).toMatch(/^\/board\/accent: an accent is a colour/);
    expect(at({ board: { accent: 'accent' } })[0]).toMatch(/^\/board\/accent: the board's accent is a colour itself/);
    const bg = (background: unknown) => issues({ ...canvas({}), layout: { kind: 'canvas', size: [100, 100], background, place: {} } });
    for (const ok of ['https://cdn.example.com/plan.png', 'data:image/svg+xml,%3Csvg%2F%3E', '/plans/floor-1.png']) expect(bg(ok)).toEqual([]);
    for (const bad of [5, 'javascript:alert(1)', '//evil.example.com/a.png', 'http://plain.example.com/a.png']) {
      expect(bg(bad)).toEqual(['/layout/background: a background is an image — an https:// address, a data:image/… URL, or a path on this site ("/plans/floor-1.png")']);
    }
    const script = 'ub.onProps(function () {});';
    expect(at({ elements: { s: { script, resources: ['https://cdn.example.com', 'https://CDN.example.com', 'https://a.example.com:443', 'https://a.example.com/lib.js'] } } })).toEqual([1, 2, 3].map(i =>
      `/elements/s/resources/${i}: an origin is "https://" and a host in lower case with nothing after it — "https://cdn.example.com"`));
    expect(at({ symbols: { pump: { path: 'M0 0h1v1z' } }, elements: { e: { template: '<svg><use href="#pump"/><use href="#nope"/><g id="own"/><use href="#own"/></svg>' } } })).toEqual([
      '/elements/e/template: <use href="#nope">: no symbol "nope" — define it in symbols, or give a part of this template id="nope"',
    ]);
    expect(issues(canvas({ t: { as: 'label', title: 'flow {{v' } }))).toContain('/parts/t/title: "flow {{v" opens a {{ it does not close — write {{field}}');
  });

  it('holds the fields of shapes, links, grid items and element props to their types', () => {
    const shapes = issues({ ...canvas({}), layout: { kind: 'canvas', size: [100, 100], place: {}, shapes: { s: { box: [0, 0, 10, 10], label: 5, dash: 'x' }, t: { text: 7, at: [5, 5], size: 'big' }, w: { line: [[0, 0], [5, 5]], width: -1 } } } });
    expect(shapes).toEqual([
      "/layout/shapes/s/label: a shape's label is words — a string",
      '/layout/shapes/s/dash: dash is true or false',
      "/layout/shapes/t/text: a shape's text is words — a string",
      "/layout/shapes/t/size: a shape's size is a number above 0",
      "/layout/shapes/w/width: a shape's width is a number above 0 — or 0, for a box or a path that has a \"fill\" and no outline",
    ]);
    const parts = { a: { as: 'label', title: 'A' }, b: { as: 'label', title: 'B' } };
    const links = issues({ ...canvas(parts), layout: { kind: 'canvas', size: [400, 200], place: { a: [0, 0], b: [200, 0] }, links: { l: { from: 'a', to: 'b', width: -3, label: 5, dash: 'yes' } } } });
    expect(links).toEqual([
      '/layout/links/l/width: a link’s width is a number above 0',
      '/layout/links/l/label: a link’s label is words — a string, with {{field}} for a value',
      '/layout/links/l/dash: dash is true or false',
    ]);
    expect(issues({ ...canvas(parts), layout: { kind: 'grid', items: [{ id: 'a', height: -5 }, { id: 'b', height: 'tall' }] } })).toEqual([
      '/layout/items/0/height: a height is a number of pixels above 0',
      '/layout/items/1/height: a height is a number of pixels above 0',
    ]);
    const cell = (more: object) => issues({ ...canvas(parts), layout: { kind: 'grid', items: ['b', { canvas: { size: [400, 2000], place: { a: [0, 0] } }, ...more }] } });
    expect(cell({ height: 300, scroll: 'y', fixed: 60 })).toEqual([]);
    expect(cell({ scroll: 'y' })).toEqual(['/layout/items/1: a cell that scrolls says how tall it is: "height": <pixels> (the least it takes, with "grow")']);
    expect(cell({ height: 300, scroll: 'down' })).toEqual([expect.stringMatching(/^\/layout\/items\/1\/scroll: "scroll" is "y"/)]);
    expect(cell({ height: 300, fixed: 60 })).toEqual([expect.stringMatching(/^\/layout\/items\/1\/fixed: .* it goes with "scroll"$/)]);
    expect(cell({ height: 300, scroll: 'x', fixed: 400 })).toEqual([expect.stringMatching(/^\/layout\/items\/1\/fixed: .* from its left, in its own units/)]);
    expect(issues({ ...canvas(parts), layout: { kind: 'grid', items: [{ id: 'a', height: 300, scroll: 'y' }, 'b'] } })).toEqual([expect.stringMatching(/^\/layout\/items\/0\/scroll: "scroll" is for a cell that holds a canvas/)]);
    const el = { tank: { template: '<svg><rect height="{{n}}"/></svg>{{#items}}{{.}}{{/items}}', props: { n: 'number', items: 'list', on: 'boolean' } } };
    expect(issues({ ...canvas({ t: { as: 'element', element: 'tank', props: { n: 'abc', items: 'x', on: 'yes' } } }), elements: el })).toEqual([
      '/parts/t/props/n: "n" is a number — "abc" is not one; props hold a fixed value — one read from data is bound: "bind": { "n": "<field>" }',
      '/parts/t/props/items: "items" is a list — "x" is not one; props hold a fixed value — one read from data is bound: "bind": { "items": "<field>" }',
      '/parts/t/props/on: "on" is a boolean — "yes" is not one; props hold a fixed value — one read from data is bound: "bind": { "on": "<field>" }',
    ]);
    // A prop that is already bound and also written in props (its declared type taken for a value): the message says to leave it out.
    expect(issues({ ...canvas({ t: { as: 'element', element: 'tank', props: { items: 'list' }, bind: { items: 'rows' } } }), elements: el })).toContain(
      '/parts/t/props/items: "items" is bound in "bind" — the data fills it, so remove it from props (props hold only fixed values; "list" is not a list)',
    );
  });

  it('links parts drawn on its own canvas — not a group itself, not a part of another cell; names no part like a cell', () => {
    const parts = {
      a: { as: 'label', title: 'A' }, b: { as: 'label', title: 'B' },
      g: { as: 'group', size: [100, 60], parts: { x: { as: 'label', title: 'X' } }, place: { x: [0, 0] } },
    };
    const grid = issues({ ...canvas(parts), layout: { kind: 'grid', items: ['b', { canvas: { size: [400, 200], place: { a: [0, 0], g: [200, 0] }, links: { l: { from: 'a', to: 'b' }, m: { from: 'g', to: 'a' }, n: { from: 'g/x', to: 'a' } } } }] } });
    expect(grid).toEqual([
      '/layout/items/1/canvas/links/l/to: no part "b" to link',
      '/layout/items/1/canvas/links/m/from: no part "g" to link',
    ]);
    expect(issues({ ...canvas({ 'cell-1': { as: 'label', title: 'C' } }), layout: { kind: 'grid', items: ['cell-1'] } })).toEqual([
      '/layout/items/0: "cell-1" is the name a grid gives a cell — name the part otherwise',
    ]);
    const inner = issues({ ...canvas({ g: { as: 'group', size: [100, 60], parts: { 'x/y': { as: 'label', title: 'X' } }, place: { 'x/y': [0, 0] } } }), layout: { kind: 'canvas', size: [200, 200], place: { g: [0, 0] } } });
    expect(inner).toEqual(['/parts/g/parts/x/y: a part id has no "/" — "/" joins a group and its parts ("<group>/x-y")']);
  });

  it('reports a key the board has no place for, wherever it is — it would be kept but never drawn', () => {
    const found = issues({
      ...canvas({ a: { as: 'label', title: 'A' } }),
      statuses: { hot: { tone: 'alarm', color: 'red' } },
      layout: { kind: 'canvas', size: [100, 100], place: { a: [0, 0] }, nodes: [], shapes: { s: { box: [0, 0, 5, 5], color: '#fff' } } },
      triggers: [{ on: { event: 'open' }, do: [{ action: 'emit', name: 'x', target: 'y' }] }],
    });
    expect(found.filter(f => /has no place here/.test(f)).map(f => f.split(':')[0]).sort()).toEqual([
      '/layout/nodes', '/layout/shapes/s/color', '/statuses/hot/color', '/triggers/0/do/0/target',
    ]);
    expect(found).toContain('/statuses/hot/color: "color" has no place here — it would be kept but never drawn; this holds tone, label, glyph, emphasis');
  });

  it('advises, without refusing, a header clock that names a field — a kicker or subtitle with a hole reads its field', () => {
    const hints = (board: unknown) => validateBoard(board).filter(i => i.hint).map(i => `${i.at}: ${i.message}`);
    const head = (extra: Record<string, unknown>) => ({ ...canvas({ h: { as: 'header', of: 'plant', title: '{{name}}', ...extra } }), data: { ...data, plant: { from: 'plant', path: '/plant', fields: { name: {} } } } });
    expect(hints(head({ subtitle: '{{name}} shift', kicker: 'Plant {{name}}' }))).toEqual([]);
    expect(hints(head({ clock: 'time' }))).toEqual([
      '/parts/h/clock: "clock" is true (the time of day) — it does not read a field; leave it out, or name the field in "time" (or "date")',
    ]);
    expect(hints(head({ clock: true, subtitle: 'Day shift' }))).toEqual([]);
    expect(issues(head({ subtitle: '{{name}}', clock: 'time' }))).toEqual([]);
    // a hole the header's data does not close is refused in a kicker as in a title
    expect(issues(head({ kicker: 'Plant {{name' }))).toEqual(['/parts/h/kicker: "Plant {{name" opens a {{ it does not close — write {{field}}']);
  });

  it("takes a header's time and date as fields of what it reads — a field name, and data to read it from", () => {
    const withData = { ...data, plant: { from: 'plant', path: '/plant', fields: { updatedAt: {} } } };
    const head = (extra: Record<string, unknown>, reads = true) => ({ ...canvas({ h: { as: 'header', ...(reads ? { of: 'plant' } : {}), title: 'Plant', ...extra } }), data: withData });
    expect(issues(head({ time: 'updatedAt', date: 'updatedAt', since: 'updatedAt' }))).toEqual([]);
    expect(issues(head({ time: 'updatedAt', clock: true }))).toEqual([]);
    expect(issues(head({ time: 'updatedAt' }, false))).toEqual([
      '/parts/h/time: "time" reads a field, but this header reads no data — give "of": "<data>" or "<data>[<key>]"',
    ]);
    expect(issues(head({ since: 14 }))).toEqual([
      '/parts/h/since: "since" names a field of what the header reads — the time the data gives, shown as how long ago, as a text like 2026-11-02T14:10:00Z',
    ]);
    expect(issues(head({ time: 14, date: '' }))).toEqual([
      '/parts/h/time: "time" names a field of what the header reads — the time the data gives, as a text like 2026-11-02T14:10:00Z',
      '/parts/h/date: "date" names a field of what the header reads — the date the data gives, as a text like 2026-11-02T14:10:00Z',
    ]);
  });

  it('takes a box that shows a state — the item it reads, the field whose state colours it, how it is filled', () => {
    const shapes = (shape: Record<string, unknown>, more: Record<string, unknown> = {}) => issues(canvas({ a: { as: 'stat', of: 'totals', show: 'count' } }, { shapes: { zone: shape }, ...more }));
    expect(shapes({ box: [0, 0, 50, 30], of: 'equipment[PR-01]', show: 'state', fill: 'tone' })).toEqual([]);
    expect(shapes({ box: [0, 0, 50, 30], of: 'equipment[PR-01]', show: 'state', fill: 'hatch' })).toEqual([]);
    expect(shapes({ box: [0, 0, 50, 30], of: 'equipment[PR-01]', show: 'state' })).toEqual([]);
    expect(shapes({ box: [0, 0, 50, 30], show: 'state' })).toEqual(['/layout/shapes/zone/show: a shape shows a field "of" a data item — give "of": "<data>" or "<data>[<key>]"']);
    expect(shapes({ box: [0, 0, 50, 30], of: 'equipment[PR-01]', fill: 'tone' })).toEqual(['/layout/shapes/zone/show: a shape shows the state of a field "of" a data item — give "show": "<field>"']);
    expect(shapes({ box: [0, 0, 50, 30], of: 'equipment[PR-01]', show: 'count' })).toEqual(['/layout/shapes/zone/show: "count" has no "state" in /data/equipment/fields — the field that colours a shape needs one: "fields": { "count": { "state": { "<value>": "<status>" } } } ("raw" when its values already are status names)']);
    expect(shapes({ box: [0, 0, 50, 30], of: 'equipment[PR-01]', show: 'state', fill: 'blue' })).toEqual([
      '/layout/shapes/zone/fill: "fill" is how the inside of a box or a path that shows a state is drawn — "tone" (filled in its colour) or "hatch" (hatched in it, which reads without colour)',
    ]);
    // only a box reads a state
    expect(shapes({ text: 'North', at: [5, 5], of: 'equipment[PR-01]', show: 'state' })).toEqual([
      '/layout/shapes/zone/of: only a box, a line or a path shows a state — a text is drawn as it is; leave "of", "show" out',
    ]);
    expect(shapes({ line: [[0, 0], [5, 5]], fill: 'tone' })).toEqual(['/layout/shapes/zone/fill: "fill" is the inside of a box or a path — a line has none; leave it out']);
    // a line and a path show a state; a path has an inside
    expect(shapes({ line: [[0, 0], [5, 5]], of: 'equipment[PR-01]', show: 'state' })).toEqual([]);
    expect(shapes({ path: 'M0 0 L40 0 L40 30 Z', of: 'equipment[PR-01]', show: 'state', fill: 'hatch' })).toEqual([]);
    // a box in a group reads the group's data unless it names its own
    const group = (shape: Record<string, unknown>) => issues(canvas({ g: { as: 'group', of: 'equipment[PR-01]', size: [100, 60], parts: { v: { as: 'stat', show: 'state' } }, place: { v: [0, 0] }, shapes: { z: shape } } }));
    expect(group({ box: [0, 0, 100, 60], show: 'state', fill: 'tone' })).toEqual([]);
  });

  it('advises, without refusing, an element no part draws and a status a trigger waits for that its field never takes', () => {
    const hints = (board: unknown) => validateBoard(board).filter(i => i.hint).map(i => `${i.at}: ${i.message}`);
    const elements = { used: { template: '<svg><circle r="3"/></svg>' }, spare: { template: '<svg><circle r="3"/></svg>' } };
    expect(hints({ ...canvas({ u: { as: 'element', element: 'used' } }), elements })).toEqual([
      '/elements/spare: no part draws "spare" — add a part { "as": "element", "element": "spare" }, or remove it',
    ]);
    const k = { as: 'status-card', of: 'pump', show: ['state'] };
    const pump = { from: 'plant', path: '/pump', fields: { state: { state: { run: 'ok', '*': 'alarm' } } } };
    const never = hints({ ...canvas({ k }), data: { ...data, pump }, triggers: [{ on: { event: 'enter', part: 'k', field: 'state', status: 'warn' }, do: [{ action: 'emit', name: 'x' }] }] });
    expect(never).toHaveLength(1);
    expect(never[0]).toMatch(/^\/triggers\/0\/on\/status: "k" is never in "warn" — its "state" names: /);
  });

  it('keeps names to their lengths: events 64, board ids 100, element and symbol names 40', () => {
    const long = (n: number) => 'x'.repeat(n);
    const t = (action: Record<string, unknown>) => issues({ ...canvas({}), triggers: [{ on: { event: 'open' }, do: [action] }] });
    expect(t({ action: 'emit', name: long(65) })).toEqual(['/triggers/0/do/0/name: an event is named, 1 to 64 characters: "name": "<event>"']);
    expect(t({ action: 'go-to-board', board: long(101) })).toEqual(['/triggers/0/do/0/board: "board" is the id of another board of this workspace']);
    expect(issues({ ...canvas({}), elements: { [`e${long(40)}`]: { template: '<svg/>' } } })[0]).toMatch(/at most 40/);
  });

  it('runs a trigger that can run: a part enters one status at a time, and waits for at least one', () => {
    const board = (on: Record<string, unknown>, when?: Record<string, unknown>) => ({
      ...canvas({ k: { as: 'status-card', of: 'equipment[P1]', show: ['state'] } }),
      triggers: [{ on, ...(when ? { when } : {}), do: [{ action: 'emit', name: 'x' }] }],
    });
    const status = (s: unknown) => issues(board({ event: 'enter', part: 'k', status: s }));
    expect(status(['alarm'])).toEqual(['/triggers/0/on/status: a part enters or leaves one status at a time — name one; to act on several, add a trigger for each']);
    expect(issues(board({ event: 'click', part: 'k' }, { part: 'k', status: [] }))).toEqual(['/triggers/0/when/status: a list of statuses names at least one — the trigger would never run']);
  });

  it('takes an element that runs a script in a frame — a template or a script, one of them; what it loads an https:// origin', () => {
    const script = 'ub.onProps(function (p) { document.body.textContent = p.value; });';
    expect(issues({ ...canvas({}), elements: { counter: { script, style: 'body{margin:0}', resources: ['https://cdn.example.com'], props: { value: 'number' } } } })).toEqual([]);
    expect(issues({ ...canvas({}), elements: { a: { template: '<b/>', script }, b: {}, c: { script, resources: ['http://cdn.example.com/x.js'] }, d: { template: '<svg/>', resources: ['https://x.example.com'] } } })).toEqual([
      '/elements/a/template: an element has a "template" — markup with {{prop}} holes — or a "script" run in a sandboxed frame, one of them',
      '/elements/b/template: an element has a "template" — markup with {{prop}} holes — or a "script" run in a sandboxed frame, one of them',
      '/elements/c/resources/0: an origin is "https://" and a host in lower case with nothing after it — "https://cdn.example.com"',
      '/elements/d/resources: a template element loads nothing — resources are a script element’s',
    ]);
  });

  it('refuses a hole in the CSS of an element — nothing fills it', () => {
    const board = {
      ...canvas({ c: { as: 'element', element: 'ring', of: 'totals' } }),
      elements: { ring: { template: '<i>{{a}}</i>', style: 'i{background:conic-gradient(red calc(1% * {{a}}), #333 0)}', props: { a: 'number' } } },
    };
    expect(issues(board)).toEqual([expect.stringMatching(/^\/elements\/ring\/style: "\{\{a\}\}" — holes are filled in the template only/)]);
  });

  it('refuses an element of a whole list bound to a field of its items, and takes one computed from them', () => {
    const board = (fields?: unknown) => ({
      data: { rows: { from: 'plant', path: '/rows', list: '/value', ...(fields ? { fields } : {}) } },
      elements: { tally: { template: '<b>{{n}}</b>', props: { n: 'number' } } },
      parts: { t: { as: 'element', element: 'tally', of: 'rows', bind: { n: 'n' } } },
      layout: { kind: 'grid', items: ['t'] },
    });
    expect(issues(board())).toEqual([expect.stringMatching(/^\/parts\/t\/bind\/n: "rows" is a list, and "n" a field of one item of it/)]);
    expect(issues(board({ n: { derive: { op: 'count' } } }))).toEqual([]);
  });

  it('takes an element of words alone — the look is a reason to draw one', () => {
    const board = {
      ...canvas({ c: { as: 'element', element: 'card', of: 'totals' } }),
      elements: { card: { template: '<b>{{a}}</b><span>{{b}}</span>', props: { a: 'string', b: 'string' } } },
    };
    expect(validateBoard(board)).toEqual([]);
  });

  describe('a theme token with a fallback in an element', () => {
    const element = (def: Record<string, unknown>, head?: Record<string, unknown>) => ({
      ...canvas({ d: { as: 'element', element: 'dial', of: 'totals' } }),
      ...(head ? { board: head } : {}),
      elements: { dial: { template: '<svg><circle r="{{a}}"/></svg>', props: { a: 'number' }, ...def } },
    });
    const hints = (board: unknown) => validateBoard(board).filter(i => i.hint).map(i => `${i.at}: ${i.message}`);

    it('says the fallback is never drawn where the theme always sets the token', () => {
      expect(hints(element({ style: 'circle{fill:var(--u-widget-bg, #f6f4ef)}' }))).toEqual([
        '/elements/dial/style: "var(--u-widget-bg, #f6f4ef)" never draws its fallback — the theme always sets --u-widget-bg, so it is the theme’s colour (a skin that names it replaces that); write the colour itself to keep it fixed, or leave the fallback out',
      ]);
    });

    it('reads a fallback that is itself a function, and the inline style of the markup', () => {
      const board = element({ template: '<svg><circle style="stroke:var(--u-widget-border,rgba(0,0,0,.2))" r="{{a}}"/></svg>' });
      expect(hints(board)).toEqual([
        '/elements/dial/template: "var(--u-widget-border,rgba(0,0,0,.2))" never draws its fallback — the theme always sets --u-widget-border, so it is the theme’s colour (a skin that names it replaces that); write the colour itself to keep it fixed, or leave the fallback out',
      ]);
    });

    it('counts the rest of the tokens it found, once', () => {
      const board = element({ style: 'a{fill:var(--u-widget-bg,#fff)}b{fill:var(--u-widget-text,#000)}c{fill:var(--u-widget-bg,#eee)}' });
      expect(hints(board)).toEqual([
        '/elements/dial/style: "var(--u-widget-bg,#fff)" never draws its fallback — the theme always sets --u-widget-bg, so it is the theme’s colour (a skin that names it replaces that); write the colour itself to keep it fixed, or leave the fallback out (also --u-widget-text)',
      ]);
    });

    it('stays silent where the board’s skin or accent sets the token, where the theme does not, and where there is no fallback', () => {
      const style = 'a{fill:var(--u-widget-bg,#fff)}b{fill:var(--u-widget-primary,#c00)}';
      expect(hints(element({ style }, { skin: { palette: { paper: '#101010' } }, accent: '#0a0' }))).toEqual([]);
      expect(hints(element({ style: 'a{border-radius:var(--u-widget-radius,4px)}b{fill:var(--u-widget-negative)}c{fill:var(--other,#fff)}' }))).toEqual([]);
    });

    it('leaves the pictures alone: an image reads no variables, so its fallback is the colour it draws', () => {
      const image = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cpath fill='var(--u-widget-text,%20%231c1b19)'/%3E%3C/svg%3E")`;
      expect(hints(element({ style: `.m{background-image:${image}}` }))).toEqual([]);
      expect(hints(element({ style: `.m{background-image:url('data:image/svg+xml,<svg fill="var(--u-widget-bg, #fff)"/>')}` }))).toEqual([]);
    });

    it('speaks for the token a skin leaves alone', () => {
      expect(hints(element({ style: 'a{fill:var(--u-widget-bg,#fff)}b{color:var(--u-widget-text,#000)}' }, { skin: { palette: { paper: '#101010' } } }))).toEqual([
        '/elements/dial/style: "var(--u-widget-text,#000)" never draws its fallback — the theme always sets --u-widget-text, so it is the theme’s colour (a skin that names it replaces that); write the colour itself to keep it fixed, or leave the fallback out',
      ]);
    });
  });

  it('takes a where that says a field is not a value or is one of some, in a data read and in a derived field', () => {
    const withWhere = (where: unknown, derive?: unknown) => ({ ...canvas({ s: { as: 'stat', of: 'totals', show: 'n' } }), data: { ...data, rooms: { from: 'plant', path: '/plant/rooms', list: '/value', key: 'id', where, ...(derive !== undefined && { fields: { n: { derive } } }) }, totals: { from: 'plant', path: '/plant/totals', list: '/value', fields: { n: { derive } } } } });
    expect(issues(withWhere({ room: { not: '704' }, floor: { in: [1, 2] } }))).toEqual([]);
    expect(issues(withWhere({ room: { not: {} } }))).toEqual(['/data/rooms/where/room: a "where" value is a string, a number or true/false — or { "not": value } (any other), { "in": [values] } (one of them)']);
    expect(issues(withWhere({ room: { in: [] } }))[0]).toContain('/data/rooms/where/room: a "where" value is');
    expect(issues(withWhere({ room: { like: '7' } }))[0]).toContain('/data/rooms/where/room: a "where" value is');
    expect(issues(withWhere({ room: '704' }, { op: 'count', where: { state: { not: 'free' } } }))).toEqual([]);
    expect(issues(withWhere({ room: '704' }, { op: 'count', where: { state: { in: [] } } }))[0]).toContain('/derive/where: "where" is');
  });

  it('checks a data read: where on a list, the request time, and statuses', () => {
    const board = {
      ...canvas({}),
      statuses: { down: { tone: 'red' }, slow: { tone: 'warn', emphasis: 'glow' } },
      data: {
        air: { from: 'gov', path: '/air?date={{now:yyyyMMdd}}', list: '/items', key: 'station', where: { item: 'PM10' }, now: { delay: 2400, step: 3600 }, zone: 'Asia/Seoul' },
        bad: { from: 'gov', path: 'air', where: { item: ['PM10'] }, now: { step: 0 } },
      },
    };
    expect(issues(board)).toEqual([
      '/statuses/down/tone: "red" is not a tone — use ok · info · watch · warn · alarm · off · idle · accent · past · now · next',
      '/statuses/slow/emphasis: "glow" is not an emphasis — use invert · hatch · stamp · blink · strike',
      '/data/bad/path: a data read needs "path": the request, starting with "/" — or "ref" for an adapter that is not an HTTP connector',
      '/data/bad/where: "where" keeps the items of a "list" whose fields are what it says: { "field": value }, { "field": { "not": value } } or { "field": { "in": [values] } }',
      '/data/bad/now/step: "step" is how often the source has new data, in seconds (more than 0)',
    ]);
  });

  it('takes an adapter’s own reference as one item that says itself how current it is', () => {
    const read = (q: Record<string, unknown>, show = 'load') => issues({ data: { pump: { from: 'cmms', ref: 'pump-a', ...q } }, parts: { s: { as: 'stat', of: 'pump', show } }, layout: { kind: 'grid', items: ['s'] } });
    expect(read({ fields: { load: { unit: '%' } } })).toEqual([]);
    expect(read({ fields: { load: { at: '' } } })).toEqual([]);
    expect(read({ path: '/pumps' })).toEqual(['/data/pump/path: a data read is either asked a "path" (an HTTP connector) or given a "ref" (another adapter) — not both']);
    expect(read({ list: '/value', fresh: 60 })).toEqual([
      '/data/pump/list: a "ref" read answers one item and says itself how current it is — "list" belongs to a "path" read',
      '/data/pump/fresh: a "ref" read answers one item and says itself how current it is — "fresh" belongs to a "path" read',
    ]);
    expect(issues({ data: { q: { from: 'gov', path: '/x', fields: { v: { at: '' } } } }, parts: { s: { as: 'stat', of: 'q', show: 'v' } }, layout: { kind: 'grid', items: ['s'] } }))
      .toEqual(['/data/q/fields/v/at: "at" is where the value lives in an item, starting with "/"']);
  });

  it('says a part binds only what it reads when a bind names another data', () => {
    const board = {
      data: { gate: { from: 'x', path: '/gate' }, summary: { from: 'x', path: '/summary' } },
      elements: { box: { template: '<b>{{a}}</b>', props: { a: 'number' } } },
      parts: { g: { as: 'element', element: 'box', of: 'gate', bind: { a: 'summary.queue' } } },
      layout: { kind: 'grid', items: ['g'] },
    };
    expect(issues(board)).toEqual(['/parts/g/bind/a: "summary.queue" reads "summary", but this part reads "gate" — a part binds only fields of what it reads; show "summary" with a part of its own (in a group they sit together)']);
    expect(issues({ ...board, parts: { g: { ...board.parts.g, bind: { a: '190' } } } })).toEqual(['/parts/g/bind/a: "190" is a fixed value — it goes in "props"; "bind" names a field of "gate"']);
  });

  it('says a bind names one field when it is given a text made of several', () => {
    const board = {
      data: { rooms: { from: 'x', path: '/rooms' } },
      elements: { card: { template: '<b>{{meta}}</b>', props: { meta: 'string' } } },
      parts: { r: { as: 'element', element: 'card', of: 'rooms', bind: { meta: 'age · {{teachers}}' } } },
      layout: { kind: 'grid', items: ['r'] },
    };
    expect(issues(board)).toEqual(['/parts/r/bind/meta: "age · {{teachers}}" — "bind" names one field of "rooms" ("<field>", "<field>.status" or "<field>.tone"); to show two fields in one text, give the element a prop for each and bind each of them']);
    // a plain name that is none still gets the short form
    expect(issues({ ...board, parts: { r: { ...board.parts.r, bind: { meta: '/age' } } } })).toEqual(['/parts/r/bind/meta: "/age" — write a field of "rooms", "<field>.status" or "<field>.tone"']);
  });

  it('places a part once — an each part makes one per item by itself', () => {
    const board = { data: { b: { from: 'x', path: '/b', list: '/v', key: 'id' } }, parts: { berth: { as: 'status-card', show: 'v', each: 'b' }, h: { as: 'header', title: 'H' } }, layout: { kind: 'grid', items: ['h', ['berth', 4], ['berth', 4]] } };
    expect(issues(board)).toEqual(['/layout/items/2/0: "berth" is placed twice — an "each" part makes one per item by itself: place it once']);
    expect(issues({ ...board, layout: { kind: 'grid', items: ['h', ['berth', 4], 'h'] } })).toEqual(['/layout/items/2: "h" is placed twice — a part is placed once; for another like it, add a part (a preset keeps them alike)']);
  });

  it('takes the time an answer says its whole list is of, only for a list', () => {
    const read = (q: Record<string, unknown>) => issues({ data: { q: { from: 'bank', path: '/types', ...q } }, parts: { c: { as: 'chart.bar', of: 'q' } }, layout: { kind: 'grid', items: ['c'] } });
    expect(read({ list: '/value', answerTime: '/updatedAt' })).toEqual([]);
    expect(read({ list: '/value', answerTime: 'updatedAt' })).toEqual(['/data/q/answerTime: "answerTime" is where the answer holds its time, a JSON Pointer starting with "/"']);
    expect(read({ time: '/observedAt' })).toEqual(['/data/q/time: "time" names the field holding when the source observed the item — "observedAt", not a JSON Pointer; a field that lives deeper says where with its "at"']);
    expect(read({ answerTime: '/updatedAt' })).toEqual(['/data/q/answerTime: without a "list" the answer is the item, and when it was observed is the field "time" names ("time": "<field>") — leave "answerTime" out']);
  });
});

describe('validateBoard — triggers', () => {
  const parts = {
    card: { as: 'status-card', of: 'equipment[PR-01]', show: 'state' },
    t: { as: 'stat', of: 'totals', show: 'count' },
    eq: { as: 'status-card', each: 'equipment', show: 'state' },
  };
  const withTriggers = (triggers: unknown) => {
    const b = canvas(parts);
    return { ...b, layout: { ...b.layout, place: { ...b.layout.place, eq: { 'PR-01': [200, 10, 150, 70] } } }, triggers };
  };

  it('takes triggers on the parts, statuses and actions a board has', () => {
    expect(issues(withTriggers([
      { on: { event: 'click', part: 'card' }, when: { part: 'card', status: ['alarm', 'warn'] }, do: [{ action: 'emit', name: 'card-details' }] },
      { on: { event: 'enter', part: 'eq/PR-02', status: 'alarm' }, do: [{ action: 'focus', part: 'eq/PR-02' }, { action: 'open-link', url: '/boards/{{board}}?part={{part}}&status={{status}}' }] },
      { on: { event: 'open' }, do: [{ action: 'go-to-board', board: 'b2' }] },
    ]))).toEqual([]);
  });

  it('names what is wrong in a trigger, where it is', () => {
    expect(issues(withTriggers([
      { on: { event: 'click', part: 'pump' }, do: [] },
      { on: { event: 'enter', part: 't', status: 'busy' }, do: [{ action: 'open-link', url: 'javascript:alert(1)' }] },
      { on: { event: 'click', part: 'eq' }, when: { part: 'card', field: 'count', status: 'ok' }, do: [{ action: 'open-link', url: '/x/{{node}}' }, { action: 'write' }] },
    ]))).toEqual([
      '/triggers/0/on/part: no part "pump" — parts: card, t, eq',
      '/triggers/0/do: a trigger does something: "do": [{ "action": "open-link" | "focus" | "emit" | "go-to-board" | "set-variable", … }]',
      '/triggers/1/on/field: a stat has no state of its own — say whose state: "field": "<a field of what it reads, with a state>"',
      expect.stringMatching(/^\/triggers\/1\/on\/status: "busy" is not a status — /),
      '/triggers/1/do/0/url: a link is an https:// address, a path here ("/…"), or on a click one field of the item that holds an address ("{{<field>}}")',
      '/triggers/2/when/field: "count" has no "state" in /data/equipment/fields — a status is a field\'s state',
      '/triggers/2/do/0/url: "{{node}}" is not a field of "equipment" — declare it in /data/equipment/fields, or write {{key}} (fields: state)',
      '/triggers/2/do/1/action: "write" is not an action — open-link · focus · emit · go-to-board · set-variable',
    ]);
  });

  it('lets a click choose a value for a variable — one it takes, or the clicked item’s — and nothing else choose', () => {
    const variables = { line: { options: ['L1', 'L2'], default: 'L1' }, eq: { options: { from: 'equipment', key: 'id' } }, day: { kind: 'date', default: '2026-01-01' } };
    const on = (event: Record<string, unknown>, action: Record<string, unknown>) => issues({ ...withTriggers([{ on: event, do: [{ action: 'set-variable', ...action }] }]), variables });
    const card = { event: 'click', part: 'card' };
    expect(on(card, { variable: 'line', value: 'L2' })).toEqual([]);
    expect(on(card, { variable: 'day', value: '2026-02-01' })).toEqual([]);
    expect(on({ event: 'click', part: 'eq' }, { variable: 'eq', value: '{{key}}' })).toEqual([]);
    expect(on({ event: 'click', part: 'eq' }, { variable: 'eq', value: '{{state}}' })).toEqual([]);
    expect(on(card, { variable: 'line', value: 'L9' })).toEqual(['/triggers/0/do/0/value: "L9" is not one of the options of "line" — L1, L2']);
    expect(on(card, { variable: 'day', value: 'soon' })).toEqual(['/triggers/0/do/0/value: "soon" is not a date — what "day" takes']);
    expect(on(card, { variable: 'shift', value: 'A' })).toEqual(['/triggers/0/do/0/variable: no variable "shift" — declared: line, eq, day']);
    expect(on(card, { variable: 'eq', value: '{{key}}' })).toEqual([expect.stringMatching(/^\/triggers\/0\/do\/0\/value: "\{\{key\}\}" is an item's/)]);
    expect(on({ event: 'click', part: 'eq' }, { variable: 'eq', value: '{{nope}}' })).toEqual([expect.stringMatching(/^\/triggers\/0\/do\/0\/value: "\{\{nope\}\}" is not a field of "equipment"/)]);
    expect(on({ event: 'open' }, { variable: 'line', value: 'L2' })).toEqual([expect.stringMatching(/^\/triggers\/0\/do\/0: a variable is set by a click/)]);
  });

  it('takes values for the variables of the board gone to: written out, this board’s own, or the item’s', () => {
    const go = (part: string, given: unknown) =>
      issues({ ...withTriggers([{ on: { event: 'click', part }, do: [{ action: 'go-to-board', board: 'detail', variables: given }] }]), variables: { line: { options: ['L1'], default: 'L1' } } });
    expect(go('eq', { eq: '{{key}}', state: '{{state}}', line: '{{$line}}', tab: 'trend' })).toEqual([]);
    expect(go('card', { line: '{{$line}}' })).toEqual([]);
    const at = '/triggers/0/do/0/variables';
    expect(go('card', { eq: '{{key}}' })).toEqual([expect.stringContaining(`${at}/eq: "{{key}}" is an item's`)]);
    expect(go('eq', { eq: '{{nope}}' })).toEqual([expect.stringContaining(`${at}/eq: "{{nope}}" is not a field of "equipment"`)]);
    expect(go('eq', { eq: '{{$nope}}' })).toEqual([expect.stringContaining(`${at}/eq: `)]);
    expect(go('eq', { eq: 3 })).toEqual([expect.stringContaining(`${at}/eq: the value of a variable is text`)]);
    expect(go('eq', ['{{key}}'])).toEqual([expect.stringContaining(`${at}: "variables" gives`)]);
  });
});

describe('the variables of a board', () => {
  const declared = { line: { options: ['L1', 'L2'], default: 'L1' }, pump: { options: { from: 'equipment', key: 'id' } } };
  const board = (variables: unknown, parts: Record<string, unknown>, dataExtra: Record<string, unknown> = {}) => {
    const b = canvas(parts) as Record<string, unknown>;
    return { ...b, variables, data: { ...(b.data as object), ...dataExtra } };
  };
  const problems = (b: unknown) => validateBoard(b as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
  const card = { as: 'status-card', of: 'equipment[P1]', show: ['state'] };

  it('takes the variables it declares, read in a text, an of and a where — and checks the rest with their defaults', () => {
    expect(problems(board(declared, { c: { ...card, of: 'equipment[$pump]', title: '{{$line}} · {{key}}' } }, { line: { from: 'plant', path: '/x', list: '/v', key: 'id', where: { line: { variable: 'line' } } } }))).toEqual([]);
  });

  it('says what is wrong with a declaration — the options, the default, the data they read', () => {
    expect(problems(board({ a: { options: [] }, b: { options: ['x'], default: 'y' }, c: { options: { from: 'nope', key: 'id' } }, d: { options: ['x', 'x'] }, e: { opts: ['x'] }, f: 'x' }, {})))
      .toEqual(expect.arrayContaining([
        '/variables/a/options: listed options are a list of words, at least one',
        expect.stringContaining('/variables/b/default: "y" is not one of the options'),
        expect.stringContaining('/variables/c/options/from: no data "nope"'),
        '/variables/d/options: an option is listed once',
        '/variables/e/opts: a variable has no "opts" — it has label, options, kind, default',
        '/variables/e/options: options are a list of words — ["L1", "L2"] — or { "from": "<data>", "key": "<field>" } to read the keys of the items a data reads',
        expect.stringContaining('/variables/f: a variable is { "options"'),
      ]));
  });

  it('names a variable that is not declared, where it is read', () => {
    const b = board(declared, { c: { ...card, of: 'equipment[$nope]', title: 'Line {{$gone}}' } }, { w: { from: 'plant', path: '/x', where: { line: { variable: 'missing' } } } });
    expect(problems(b)).toEqual(expect.arrayContaining([
      '/parts/c/of: no variable "nope" — declared: line, pump',
      '/parts/c/title: no variable "gone" — declared: line, pump',
      '/data/w/where/line: no variable "missing" — declared: line, pump',
    ]));
    expect(problems(board(undefined, { c: { ...card, title: 'Line {{$gone}}' } }))).toContain('/parts/c/title: "$gone" reads a variable, but the board declares none — declare it under /variables');
  });

  it('lets a path take only a variable whose options the board lists', () => {
    const at = (path: string) => problems(board(declared, {}, { w: { from: 'plant', path } }));
    expect(at('/plant/{{$line}}/pumps')).toEqual([]);
    expect(at('/plant/{{$pump}}')).toEqual(['/data/w/path: "pump" reads its options from a data — a path takes only a variable whose options the board lists; read it in a where ({ "variable": "pump" }) or an of (…[$pump]) instead']);
  });

  describe('a variable of a kind — a value no list names', () => {
    const free = { day: { kind: 'date', default: '2026-11-01' }, word: { kind: 'text', default: 'all' }, line: { options: ['L1', 'L2'], default: 'L1' } };
    const where = { line: { from: 'plant', path: '/x', list: '/v', key: 'id', where: { day: { variable: 'day' }, name: { variable: 'word' } } } };

    it('is read in a where and a text', () => {
      expect(problems(board(free, { c: { ...card, title: 'On {{$day}} — {{$word}}' } }, where))).toEqual([]);
    });

    it('is not read in a path or an of, which take a value from a set the board or its data has named', () => {
      expect(problems(board(free, {}, { w: { from: 'plant', path: '/plant/{{$day}}' } }))).toEqual([
        '/data/w/path: "day" is a variable of a kind — a value no list names — so it is read in a where ({ "variable": "day" }) or a text ({{$day}}); a path takes a value from a set the board or its data has named',
      ]);
      expect(problems(board(free, { c: { ...card, of: 'equipment[$word]' } }))).toEqual([
        '/parts/c/of: "word" is a variable of a kind — a value no list names — so it is read in a where ({ "variable": "word" }) or a text ({{$word}}); a of takes a value from a set the board or its data has named',
      ]);
    });

    it('says what is wrong with its declaration — the kind, the default, options beside it', () => {
      expect(problems(board({ a: { kind: 'hour', default: 'x' }, b: { kind: 'date' }, c: { kind: 'date', default: '2026-02-30' }, d: { kind: 'number', default: 'many' }, e: { kind: 'text', options: ['x'], default: 'x' }, f: { kind: 'datetime', default: '2026-11-03' } }, {})))
        .toEqual([
          '/variables/a/kind: a kind is one of text, number, date, datetime',
          '/variables/b/default: a variable of a kind needs a default of that kind — e.g. "2026-01-01"',
          '/variables/c/default: "2026-02-30" is not a date — e.g. "2026-01-01"',
          '/variables/d/default: "many" is not a number — e.g. "0"',
          '/variables/e: a variable has options (a set of values) or a kind (a shape of value), not both',
          '/variables/f/default: "2026-11-03" is not a datetime — e.g. "2026-01-01T00:00:00Z"',
        ]);
    });
  });

  it('checks the web fonts of a board: one family, an https:// or inline font source, a weight, a style, a few of them', () => {
    const base = canvas({}, { kind: 'canvas', size: [100, 100], place: {} });
    const at = (fonts: unknown) => validateBoard({ ...base, board: { fonts } } as never).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
    const inline = 'data:font/woff2;base64,d09GMgABAAAAAA==';
    expect(at([{ family: 'Noto Sans KR', src: 'https://fonts.example.com/NotoSansKR.woff2', weight: 700, style: 'italic' }, { family: 'Plain_Mono-2', src: inline }])).toEqual([]);
    expect(at([])).toEqual([]);
    expect(at('Noto Sans KR')).toEqual([expect.stringContaining('/board/fonts: fonts is a list')]);
    expect(at(['Noto Sans KR'])).toEqual([expect.stringContaining('/board/fonts/0: fonts is a list')]);
    // a family is one name: a stack, a quote or a rule is not
    for (const family of ['Noto, serif', '"Noto"', 'a;b', 'x{y}', '', ' ', 'u'.repeat(65), 7]) {
      expect(at([{ family, src: inline }]), String(family)).toEqual([expect.stringContaining('/board/fonts/0/family: a family is one name')]);
    }
    // a source is an https:// address or an inline font - nothing else loads
    for (const src of ['http://fonts.example.com/a.woff2', '//fonts.example.com/a.woff2', '/fonts/a.woff2', 'data:image/png;base64,AAAA', 'data:font/woff2,AAAA', 'https://fonts.example.com/a.woff2")', 'url(https://fonts.example.com/a.woff2)', 'javascript:alert(1)', '', 3]) {
      expect(at([{ family: 'A', src }]), String(src)).toEqual([expect.stringContaining("/board/fonts/0/src: a font's src is an https:// address")]);
    }
    expect(at([{ family: 'A', src: `data:font/woff2;base64,${'A'.repeat(300_001)}` }])).toEqual([expect.stringContaining('/board/fonts/0/src: an inline font over 300,000 characters')]);
    expect(at([{ family: 'A' }])).toEqual([expect.stringContaining('/board/fonts/0/src:')]);
    expect(at([{ family: 'A', src: inline, weight: 450.5 }, { family: 'B', src: inline, weight: 1000 }, { family: 'C', src: inline, style: 'oblique' }, { family: 'D', src: inline, format: 'woff2' }])).toEqual([
      '/board/fonts/0/weight: a weight is a whole number from 100 to 900 — 400 regular, 700 bold',
      '/board/fonts/1/weight: a weight is a whole number from 100 to 900 — 400 regular, 700 bold',
      '/board/fonts/2/style: a style is normal · italic',
      '/board/fonts/3/format: a font has no "format" — it has family, src, weight, style',
    ]);
    expect(at(Array.from({ length: 9 }, (_, i) => ({ family: `F${i}`, src: inline })))).toEqual([expect.stringContaining('/board/fonts: a board loads at most 8 fonts')]);
  });

  it('says a variable reference goes in a where, not anywhere else', () => {
    const b = board(declared, { c: { ...card, title: { variable: 'line' } } });
    expect(problems(b)).toContain("/parts/c/title: { \"variable\": \"line\" } is read in a data's where — a text takes {{$line}}, an of takes …[$line]");
  });
});

describe('a kind that draws rows, given one item', () => {
  const rest = (kind: string) => `and a ${kind} draws rows — it would draw nothing. Read the data ("of": "equipment") and keep the rows you want with the data's "where"; a stat, a stat list or a status card shows one item`;
  const picked = (path: string, kind: string) => `${path}: "equipment[PR-01]" is one item, ${rest(kind)}`;
  const kinds: [string, Record<string, unknown>][] = [
    ['chart.bar', { x: 'name', y: 'load' }],
    ['chart.histogram', { value: 'load' }],
    ['list', { primary: 'name' }],
    ['table', {}],
    ['bar-list', { label: 'name', value: 'load' }],
    ['status-grid', { label: 'name', value: 'load' }],
  ];

  it.each(kinds)('refuses a %s that reads one item, and takes it reading the data', (kind, options) => {
    expect(issues(canvas({ a: { as: kind, of: 'equipment[PR-01]', ...options } }))).toEqual([picked('/parts/a/of', kind)]);
    expect(issues(canvas({ a: { as: kind, of: 'equipment', ...options } }))).toEqual([]);
  });

  it('refuses it as well when the item is the one its group reads', () => {
    const group = { as: 'group', of: 'equipment[PR-01]', size: [150, 70], parts: { inner: { as: 'table' } }, place: { inner: [0, 0, 150, 70] } };
    expect(issues(canvas({ g: group }))).toEqual([picked('/parts/g/parts/inner/of', 'table')]);
    // a part of that group with a read of its own is judged by its own
    const own = { ...group, parts: { inner: { as: 'table', of: 'equipment' } } };
    expect(issues(canvas({ g: own }))).toEqual([]);
  });

  it('refuses it for a part or a group made once per item of keyed data', () => {
    const made = (path: string) => `${path}: "each": "equipment" gives one item at a time, ${rest('table')}`;
    const board = (parts: Record<string, unknown>, id: string) => ({ ...canvas(parts), layout: { kind: 'canvas', size: [400, 600], place: { [id]: { flow: { cell: [150, 70], columns: 1 } } } } });
    expect(issues(board({ t: { as: 'table', each: 'equipment' } }, 't'))).toEqual([made('/parts/t/each')]);
    const group = { as: 'group', each: 'equipment', size: [150, 70], parts: { inner: { as: 'table' } }, place: { inner: [0, 0, 150, 70] } };
    expect(issues(board({ g: group }, 'g'))).toEqual([made('/parts/g/parts/inner/of')]);
  });

  it('leaves the kinds that show one item as they are', () => {
    expect(issues(canvas({ a: { as: 'stat', of: 'equipment[PR-01]', show: 'load' }, b: { as: 'stat-list', of: 'equipment[PR-01]', show: ['load'] }, c: { as: 'status-card', of: 'equipment[PR-01]', show: ['load'] } }))).toEqual([]);
  });
});
