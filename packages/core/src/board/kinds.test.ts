import { describe, expect, it } from 'vitest';
import { help } from '@iyulab/u-widgets/tools';
import { PART_KINDS, boardWordFor, partKind } from './kinds.js';

describe('part kinds', () => {
  it("names the general built-ins by the board's words, each drawn by a widget of the library", () => {
    expect(partKind('stat')).toMatchObject({ widget: 'metric', of: 'needs' });
    expect(partKind('stat-list')).toMatchObject({ widget: 'kv', of: 'needs' });
    expect(partKind('status-card')?.shows).toMatch(/asset or place/);
    expect(partKind('gauge')?.options).toEqual(expect.arrayContaining(['min', 'max', 'form']));
  });

  it("lists every chart the library has, so a chart it adds is a kind at once", () => {
    const charts = (help() as { widget: string; category: string }[]).filter(w => w.category === 'chart').map(w => w.widget);
    expect(charts).toContain('chart.gantt');
    for (const chart of charts) expect(partKind(chart)?.widget).toBe(chart);
  });

  it("has the board's own kinds, which no widget draws", () => {
    for (const kind of ['marker', 'label', 'legend', 'group', 'element']) expect(partKind(kind)?.widget).toBeUndefined();
    expect(partKind('legend')?.of).toBe('no');
  });

  it("does not take the library's names where the board has its own word, and says the board's word", () => {
    for (const name of ['metric', 'kv', 'status', 'timeline']) expect(partKind(name)).toBeUndefined();
    expect(['metric', 'kv', 'status', 'timeline'].map(boardWordFor)).toEqual(['stat', 'stat-list', 'stat-list', undefined]);
    expect(new Set(PART_KINDS.map(k => k.kind)).size).toBe(PART_KINDS.length);
  });
});

describe('a chart part', () => {
  it('takes the options of its widget, but none that only tells a host what was pressed', () => {
    const options = partKind('chart.bar')!.options;
    expect(options).toContain('valueAxis');
    for (const kind of PART_KINDS) for (const unheard of ['selectable', 'selected']) expect(kind.options, kind.kind).not.toContain(unheard);
  });
});

describe('chartMapping', () => {
  it('gives every chart the mapping keys the library names for it, and a gantt its texture alone', async () => {
    const { chartMapping } = await import('./kinds.js');
    const { WIDGET_CATALOG } = await import('./widget-catalog.generated.js');
    for (const entry of WIDGET_CATALOG.filter(c => c.category === 'chart')) {
      for (const key of entry.mappingKeys ?? []) {
        // The tone of a bar or a point is the state of the field it shows — a board does not name it.
        if (key === 'tone' && entry.widget !== 'chart.waterfall') expect(chartMapping(entry.widget), entry.widget).not.toContain(key);
        else expect(chartMapping(entry.widget), `${entry.widget} ${key}`).toContain(key);
      }
    }
    expect(chartMapping('chart.gantt')).toContain('texture');
    expect(chartMapping('chart.bar')).not.toContain('texture');
  });
});
