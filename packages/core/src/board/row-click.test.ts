import { describe, expect, it } from 'vitest';
import { validateBoard } from './validate.js';
import { toViewDocument } from './picture.js';
import { itemOf } from '../board-input.js';
import { actionsForRow, clickableNow, firedBy, itemChosen, linkFor, rowsClickableNow } from '../triggers.js';
import type { Board, Part, Trigger } from './types.js';

const go: Trigger = { on: { event: 'click', part: 't' }, do: [{ action: 'go-to-board', board: 'detail', variables: { pump: '{{key}}', day: '{{$day}}', site: '{{site}}' } }] };
const board = (triggers: unknown, part: Part = { as: 'table', of: 'pumps', show: ['name'] }, query: Record<string, unknown> = {}): Board => ({
  variables: { day: { options: ['mon', 'tue'], default: 'tue' }, pump: { options: { from: 'pumps', key: 'id' }, default: 'first' } },
  data: { pumps: { from: 'plant', path: '/pumps', list: '/value', key: 'id', fields: { name: {}, state: {}, site: { at: '/place/site' } }, ...query } },
  parts: { t: part },
  layout: { kind: 'grid', items: ['t'] },
  triggers,
} as unknown as Board);
const errors = (b: Board) => validateBoard(b).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
const row = { id: 'P 1', name: 'Pump', state: 'run', place: { site: 7 }, _index: 0 };

describe('a click on a row of a table or a list', () => {
  for (const as of ['table', 'list']) {
    it(`hands the row’s key and fields on, from a ${as}`, () => {
      const b = board([go], { as, of: 'pumps', show: ['name'] });
      expect(errors(b)).toEqual([]);
      const { triggers } = toViewDocument(b, { keysOf: () => ['P 1'] });
      expect([...rowsClickableNow(triggers, {})]).toEqual(['t']);
      expect([...clickableNow(triggers, {})]).toEqual([]);
      const [trigger] = firedBy(triggers, { event: 'click', node: 't', row }, {});
      const on = trigger!.on as { row: Record<string, string> };
      expect(actionsForRow(trigger!.do, on.row, row)).toEqual([{ action: 'go-to-board', board: 'detail', variables: { pump: 'P 1', day: 'tue', site: '7' } }]);
      expect(firedBy(triggers, { event: 'click', node: 't' }, {})).toEqual([]);
    });
  }

  it('writes a field into a link as one component, apart from the link’s own places', () => {
    const b = board([{ on: { event: 'click', part: 't' }, do: [{ action: 'open-link', url: '/p/{{key}}?s={{state}}&at={{part}}' }] }]);
    expect(errors(b)).toEqual([]);
    const trigger = toViewDocument(b, { keysOf: () => [] }).triggers![0]!;
    const [action] = actionsForRow(trigger.do, (trigger.on as { row: Record<string, string> }).row, { ...row, state: 'a/b&{{board}}' })!;
    expect(linkFor((action as { url: string }).url, { node: 't', board: 'B' }, { base: 'https://host.test' })).toBe('https://host.test/p/P%201?s=a%2Fb%26%7B%7Bboard%7D%7D&at=t');
  });

  it('reads a nested field from the row a table hands back, its objects spread into dotted keys', () => {
    const at = { a: '/place/site', b: '/place/tags/1', c: '/x~1y/z' };
    const act = (r: Record<string, unknown>) => actionsForRow([{ action: 'set-variable', variable: 'v', value: '{{a}} {{b}} {{c}}' }], at, r);
    const done = [{ action: 'set-variable', variable: 'v', value: '7 q 1' }];
    expect(act({ place: { site: 7, tags: ['p', 'q'] }, 'x/y': { z: 1 } })).toEqual(done);
    expect(act({ 'place.site': 7, 'place.tags': ['p', 'q'], 'x/y.z': 1 })).toEqual(done);
    expect(act({ 'place.site': 7, 'place.tags': ['p'], 'x/y.z': 1 })).toBeUndefined();
  });

  it('does nothing for a row without the value', () => {
    const { triggers } = toViewDocument(board([go]), { keysOf: () => [] });
    expect(actionsForRow(triggers![0]!.do, (triggers![0]!.on as { row: Record<string, string> }).row, { id: 'P1' })).toBeUndefined();
  });

  it('is a click on the part when what it does names no field', () => {
    const { triggers } = toViewDocument(board([{ on: { event: 'click', part: 't' }, do: [{ action: 'emit', name: 'opened' }] }]), { keysOf: () => [] });
    expect([...clickableNow(triggers, {})]).toEqual(['t']);
    expect([...rowsClickableNow(triggers, {})]).toEqual([]);
  });

  it('is refused beside a click on the whole part, on a table only to be looked at, and for a field or a key there is not', () => {
    const whole = { on: { event: 'click', part: 't' }, do: [{ action: 'emit', name: 'opened' }] };
    expect(errors(board([go, whole]))[0]).toMatch(/^\/triggers\/1: a click on "t" is on one of its items/);
    expect(errors(board([go], { as: 'table', of: 'pumps', interactive: false }))[0]).toContain('"interactive": false');
    expect(errors(board([{ ...go, do: [{ action: 'set-variable', variable: 'day', value: '{{colour}}' }] }]))[0]).toContain('"{{colour}}" is not a field of "pumps"');
    const { variables: _v, ...keyless } = board([{ ...go, do: [{ action: 'open-link', url: '/p/{{key}}' }] }], undefined, { key: undefined }) as Board & { variables: unknown };
    expect(errors(keyless as Board).join('\n')).toContain('have no key');
  });

  it('is refused on a part whose items are not clicked — a bar list, a pie, a chart over a number axis, one item', () => {
    for (const part of [{ as: 'bar-list', of: 'pumps', label: 'name', value: 'name' }, { as: 'chart.pie', of: 'pumps', name: 'name', value: 'site' }, { as: 'chart.line', of: 'pumps', x: 'site', y: 'site', xAxisType: 'value' }, { as: 'stat', of: 'pumps[P1]', show: 'name' }] as Part[]) {
      expect(errors(board([go], part)).join('\n')).toContain('a table, a list, or a chart with categories');
    }
  });
});

describe('a click on a category of a chart', () => {
  const choose: Trigger = { on: { event: 'click', part: 't' }, do: [{ action: 'set-variable', variable: 'pump', value: '{{key}}' }] };
  const items = [{ id: 'P1', name: 'Same', place: { site: 7 } }, { id: 'P2', name: 'Same', place: { site: 8 } }, { id: 'P3', name: 'Other', place: { site: 9 } }];
  const placed = (b: Board, pump: string) => {
    const doc = toViewDocument(b, { keysOf: () => ['P1', 'P2', 'P3'], variables: { pump } });
    if (doc.kind !== 'grid') throw new Error('a grid');
    return { trigger: doc.triggers![0]!, choice: (doc.items[0] as { choosesItem?: Parameters<typeof itemChosen>[0] }).choosesItem! };
  };

  for (const as of ['chart.bar', 'chart.line', 'chart.area', 'chart.waterfall']) {
    it(`hands on the item of the ${as} category pressed, and tells which is chosen now`, () => {
      const b = board([choose], { as, of: 'pumps', x: 'name', y: 'site' } as Part);
      expect(errors(b)).toEqual([]);
      const { trigger, choice } = placed(b, 'P2');
      const pressed = itemOf({ type: 'select', data: { name: 'Same', dataIndex: 1, _index: 1 } }, { items, x: 'name' })!;
      expect(actionsForRow(trigger.do, (trigger.on as { row: Record<string, string> }).row, pressed)).toEqual([{ action: 'set-variable', variable: 'pump', value: 'P2' }]);
      expect(items.map(item => itemChosen(choice, item))).toEqual([false, true, false]);
    });
  }

  it('hands on only the field on the axis where a category is one item of each group', () => {
    const grouped = { as: 'chart.bar', of: 'pumps', x: 'site', y: 'site', color: 'name' } as Part;
    expect(errors(board([choose], grouped))[0]).toContain('one of each "name". What a click on it hands on is {{site}}');
    const day: Trigger = { on: { event: 'click', part: 't' }, do: [{ action: 'go-to-board', board: 'site', variables: { site: '{{site}}' } }] };
    const b = board([day], grouped);
    expect(errors(b)).toEqual([]);
    const trigger = toViewDocument(b, { keysOf: () => [] }).triggers![0]!;
    // The library names the category, not a row: the item is found by it, and its value handed on as the source has it.
    const drawn = items.map(item => ({ ...item, site: item.place.site }));
    const pressed = itemOf({ type: 'select', data: { name: '8', dataIndex: 1 } }, { items: drawn, x: 'site' })!;
    expect(actionsForRow(trigger.do, (trigger.on as { row: Record<string, string> }).row, pressed)).toEqual([{ action: 'go-to-board', board: 'site', variables: { site: '8' } }]);
  });

  it('is no item where the library tells of a category the data does not have', () => {
    expect(itemOf({ type: 'select', data: { name: 'Total', _index: 9 } }, { items, x: 'name' })).toBeUndefined();
    expect(itemOf({ type: 'select', data: { name: 'Gone' } }, { items, x: 'name' })).toBeUndefined();
  });
});
