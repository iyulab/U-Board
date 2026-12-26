import { describe, expect, it } from 'vitest';
import type { Adapter } from '../adapter';
import { isHttpRef, readHttpRef, resolvedReading } from '../http-ref';
import { drawBoard } from './draw';
import type { Board } from './types';
import { validateBoard } from './validate';
import { resolveDocument } from '../resolve-document';
import type { ResolvedGridView } from '../resolve-document';

// An answer keyed by names, read as a list because the board says so.
const ANSWER = { by_line: { press: { kw: 40, state: 'run', jobs: [{ id: 'a', n: 1 }] }, paint: { kw: 12, state: 'trip', jobs: [{ id: 'b', n: 5 }] } }, ages: { p50: 0, p90: 70 } };

const source: Adapter = {
  id: 'plant',
  async resolve(ref) {
    const reading = isHttpRef(ref) ? readHttpRef(ANSWER, ref, Date.now()) : undefined;
    return reading?.ok ? resolvedReading(reading) : { value: undefined, quality: 'disconnected', reason: reading?.reason ?? 'address', message: reading?.message };
  },
};

const board = (query: object): Board => ({
  statuses: { running: { tone: 'ok', label: 'Running' }, tripped: { tone: 'alarm', label: 'Tripped' } },
  data: {
    lines: { from: 'plant', path: '/x', list: '/by_line', key: 'line', members: true, fields: { kw: { label: 'Power', unit: 'kW' }, state: { state: { run: 'running', trip: 'tripped' } } } },
    ages: { from: 'plant', path: '/x', list: '/ages', key: 'p', ...query },
  },
  parts: {
    power: { as: 'chart.bar', of: 'lines', x: 'line', y: ['kw'] },
    press: { as: 'stat', of: 'lines[press]', show: 'kw' },
    each: { as: 'stat', each: 'lines', show: 'kw', title: '{{key}}' },
    ages: { as: 'table', of: 'ages', show: ['p', 'minutes'] },
  },
  layout: { kind: 'grid', items: ['power', 'press', 'each', 'ages'] },
}) as unknown as Board;

describe('a read of an object keyed by names (`members`)', () => {
  it('draws a chart, one item, a part per member and a table from the one answer', async () => {
    const drawn = board({ members: { value: 'minutes' } });
    expect(validateBoard(drawn)).toEqual([]);
    const { picture, notLists, unread } = await drawBoard(drawn, (_adapter, ref) => source.resolve(ref));
    expect({ notLists, unread }).toEqual({ notLists: [], unread: {} });
    const { items } = (await resolveDocument(picture, [source])) as ResolvedGridView;
    const widget = (id: string) => (items.find(item => item.id === id) as { widget: { props: Record<string, unknown>; quality?: Record<string, string> } }).widget;
    expect(items.map(item => item.id)).toEqual(['power', 'press', 'each/press', 'each/paint', 'ages']);
    expect(items.flatMap(item => Object.values(widget(item.id).quality ?? {})).filter(quality => quality !== 'live')).toEqual([]);
    expect(widget('power').props.data).toMatchObject([{ line: 'press', kw: 40 }, { line: 'paint', kw: 12 }]);
    expect(JSON.stringify(widget('press').props)).toContain('40');
    expect(JSON.stringify(widget('each/paint').props)).toMatch(/paint.*12|12.*paint/);
    expect(widget('ages').props.data).toMatchObject([{ p: 'p50', minutes: 0 }, { p: 'p90', minutes: 70 }]);
  });

  it('is said with the object’s place and the field its names go in, and the field plain values go in', () => {
    const says = (query: object) => validateBoard(board(query)).map(issue => `${issue.at}: ${issue.message}`);
    expect(says({ members: 'minutes' })).toEqual([expect.stringMatching(/^\/data\/ages\/members: "members" is true/)]);
    expect(says({ members: true, list: undefined })).toContainEqual(expect.stringMatching(/^\/data\/ages\/members: .*give both/));
    expect(says({ members: { value: 'p' } })).toEqual([expect.stringMatching(/^\/data\/ages\/members\/value: "p" holds each member’?'?s name/)]);
    expect(says({ members: true, pivot: { key: 'p', value: 'v' } })).toContainEqual(expect.stringMatching(/^\/data\/ages\/pivot: "members" makes a list/));
  });
});
