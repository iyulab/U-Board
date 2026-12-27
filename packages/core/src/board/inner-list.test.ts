import { describe, expect, it } from 'vitest';
import { validateBoard } from './validate.js';
import { toViewDocument } from './picture.js';
import { placedIn } from '../view-document.js';
import { readHttpRef, type HttpRef } from '../http-ref.js';
import type { Board, Field, Query } from './types.js';

const readings: Field = { at: '/log/readings', items: { day: { label: 'Day' }, flow: { label: 'Flow', unit: 'm³/h' } } };
const pumps: Query = { from: 'plant', path: '/pumps', list: '/value', key: 'id', time: 'seen', fresh: 60, fields: { name: {}, readings } };

const board = (of: string, query: Query = pumps, part: Record<string, unknown> = { as: 'chart.line', x: 'day', y: 'flow' }): Board => ({
  data: { pumps: query },
  parts: { c: { ...part, of } },
  layout: { kind: 'grid', items: ['c'] },
} as Board);

const errors = (b: Board) => validateBoard(b).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
const refOf = (b: Board) => placedIn(toViewDocument(b))[0]!.widget.bindings!.data!.ref as HttpRef;

const answer = { value: [
  { id: 'P1', seen: '2026-01-01T00:00:00Z', log: { readings: [{ day: 'mon', flow: 1 }] } },
  { id: 'P2', seen: '2026-01-01T01:00:00Z', log: { readings: [{ day: 'mon', flow: 7 }, { day: 'tue', flow: 8 }] } },
] };
const at = Date.parse('2026-01-01T01:00:30Z');

describe('a list inside a picked item', () => {
  it('is read whole, as rows, and is as current as its item', () => {
    const b = board('pumps[P2].readings');
    expect(errors(b)).toEqual([]);
    expect(refOf(b)).toMatchObject({ observedAtPath: '/seen', maxAgeSeconds: 60 });
    expect(readHttpRef(answer, refOf(b), at)).toMatchObject({ ok: true, value: answer.value[1]!.log.readings });
  });

  it('is found by the item’s place in a list with no key', () => {
    const { key: _key, ...keyless } = pumps;
    expect(readHttpRef(answer, refOf(board('pumps[0].readings', keyless)), at)).toMatchObject({ ok: true, value: answer.value[0]!.log.readings });
  });

  it('is as current as its item in such a list, too — as is a field of that item', () => {
    const { key: _key, ...keyless } = pumps;
    const day = 24 * 3600 * 1000;
    expect(readHttpRef(answer, refOf(board('pumps[1].readings', keyless)), at + day)).toMatchObject({ ok: true, lagging: true });
    const field = placedIn(toViewDocument(board('pumps[1]', keyless, { as: 'stat', show: 'name' })))[0]!.widget.bindings!;
    expect(Object.values(field)[0]!.ref).toMatchObject({ valuePath: '/value/1/name', observedAtPath: '/value/1/seen' });
  });

  it('follows the item a variable picks', () => {
    const b = { ...board('pumps[$pump].readings'), variables: { pump: { options: { from: 'pumps', key: 'id' }, default: 'first' } } } as Board;
    expect(errors(b)).toEqual([]);
    const doc = toViewDocument(b, { variables: { pump: 'P2' }, keysOf: () => ['P1', 'P2'] });
    expect(readHttpRef(answer, placedIn(doc)[0]!.widget.bindings!.data!.ref as HttpRef, at)).toMatchObject({ ok: true, value: answer.value[1]!.log.readings });
  });

  it('is written in the words its items’ fields declare', () => {
    const table = placedIn(toViewDocument(board('pumps[P2].readings', pumps, { as: 'table' })))[0]!.widget;
    expect(JSON.stringify(table.props)).toContain('Flow');
  });

  it('is refused where the field does not say what its items mean, naming the ones that do', () => {
    expect(errors(board('pumps[P1].name'))[0]).toMatch(/^\/parts\/c\/of: "name" is not declared as a list .*declared: readings/);
    expect(errors(board('pumps[P1].nothing'))[0]).toMatch(/"nothing" is not declared as a list/);
  });

  it('is refused without an item to look in', () => {
    expect(errors(board('pumps.readings'))[0]).toContain('pick the item first, "pumps[<key>].readings"');
    const { list: _list, key: _key, ...one } = pumps;
    expect(errors(board('pumps[P1].readings', one))[0]).toContain('"list": "/readings"');
  });

  it('is rows, not one item: a part that marks one item is refused', () => {
    expect(errors(board('pumps[P1].readings', pumps, { as: 'stat', show: 'flow', highlight: 'name' })).join('\n')).toContain('marks one item');
  });
});
