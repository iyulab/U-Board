import { describe, expect, it } from 'vitest';
import { checkBoard } from './check.js';
import type { Adapter } from '../adapter.js';
import { resolveDocument, type ResolvedGridView } from '../resolve-document.js';
import type { GridView } from '../view-document.js';
import { toViewDocument } from './picture.js';
import type { Board } from './types.js';

const board = (part: Record<string, unknown>, state: unknown = ['down', 0.5, 'running']): Board =>
  ({
    statuses: { running: { tone: 'ok' }, down: { tone: 'alarm' } },
    data: { d: { from: 'x', path: '/d', list: '', key: 'line', fields: { line: {}, area: {}, oee: { at: '/r/oee', state }, plan: {} } } },
    parts: { c: { of: 'd', x: 'line', y: 'oee', ...part } },
    layout: { kind: 'grid', items: ['c'] },
  }) as unknown as Board;
const widget = (part: Record<string, unknown>, state?: unknown) => {
  const item = (toViewDocument(board(part, state), { keysOf: () => [] }) as GridView).items[0] as { widget: { props?: any } };
  return item.widget;
};
/** What the chart is given once its source answered. */
const rows = async (part: Record<string, unknown>, value: unknown[], state?: unknown) => {
  const source: Adapter = { id: 'x', resolve: async () => ({ value, quality: 'live' }) };
  const doc = (await resolveDocument(toViewDocument(board(part, state), { keysOf: () => [] }) as GridView, [source])) as ResolvedGridView;
  return (doc.items[0] as unknown as { widget: { props: any } }).widget.props.data as Record<string, unknown>[];
};
const advice = (part: Record<string, unknown>) => {
  const found = checkBoard(board(part));
  return JSON.stringify(found);
};

describe('a chart of a field with a state', () => {
  it.each(['chart.bar', 'chart.line', 'chart.area', 'chart.waterfall'])('%s draws each mark in the colour of its value’s status', async as => {
    expect(widget({ as }).props.mapping.tone).toBe('oee$tone');
    const drawn = await rows({ as }, [{ line: 'A', r: { oee: 0.9 } }, { line: 'B', r: { oee: 0.2 } }, { line: 'C', r: {} }]);
    expect(drawn.map(row => row['oee$tone'] || undefined)).toEqual(['ok', 'alarm', undefined]);
  });

  it('so does a scatter', () => {
    expect(widget({ as: 'chart.scatter', x: 'plan' }).props.mapping.tone).toBe('oee$tone');
  });

  it('keeps the colours the part gives, and draws none for a field without a state', () => {
    for (const own of [{ colors: ['#123456'] }, { series: [{ color: '#123456' }] }]) expect(widget({ as: 'chart.bar', ...own }).props.mapping.tone).toBeUndefined();
    expect(widget({ as: 'chart.bar', y: 'plan' }).props.mapping.tone).toBeUndefined();
    expect(widget({ as: 'chart.waterfall', tone: 'area' }).props.mapping.tone).toBe('area');
  });

  it('leaves several series their own colours, and the check says the state is not shown', () => {
    for (const several of [{ y: ['oee', 'plan'] }, { color: 'area' }]) {
      expect(widget({ as: 'chart.bar', ...several }).props.mapping.tone).toBeUndefined();
      expect(advice({ as: 'chart.bar', ...several })).toContain('has a state');
    }
    expect(advice({ as: 'chart.scatter', x: 'plan', color: 'area' })).toContain('has a state');
    expect(advice({ as: 'chart.bar' })).not.toContain('has a state');
    expect(advice({ as: 'chart.bar', y: ['plan', 'line'] })).not.toContain('has a state');
  });
});
