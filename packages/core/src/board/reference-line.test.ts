import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Adapter } from '../adapter.js';
import { readHttpRef, resolvedReading, type HttpRef } from '../http-ref.js';
import { NodeFrame } from '../renderer/node-frame.js';
import { resolveDocument, type ResolvedGridView } from '../resolve-document.js';
import type { GridView } from '../view-document.js';
import { toViewDocument } from './picture.js';
import type { Board } from './types.js';
import { validateBoard } from './validate.js';

const given = vi.hoisted(() => ({ spec: undefined as unknown }));
vi.mock('@iyulab/u-widgets/react', async original => ({ ...(await original<object>()), UWidget: ({ spec }: { spec: unknown }) => { given.spec = spec; return null; } }));

const answers: Record<string, unknown> = {
  '/flow': [{ h: 1, q: 4 }, { h: 2, q: 8 }],
  '/limits': [{ id: 'A', name: 'Low', max: 5, color: 'red', deep: { min: 1 } }, { id: 'B', name: 'High', max: 9 }, { id: 'C', name: 'None', max: null }],
};
const plant = (down: string[] = []): Adapter => ({
  id: 'plant',
  resolve: async ref => {
    const { path } = ref as HttpRef;
    const read = down.includes(path) ? undefined : readHttpRef(answers[path], ref as HttpRef, 0);
    return read?.ok ? resolvedReading(read) : { value: undefined, quality: 'disconnected', reason: 'transport' };
  },
});
const board = (referenceLines: unknown[]): Board => ({
  data: {
    flow: { from: 'plant', path: '/flow', list: '', fields: { mean: { derive: { op: 'avg', field: 'q' } } } },
    limits: { from: 'plant', path: '/limits', list: '', key: 'id', fields: { max: { digits: 1 }, min: { at: '/deep/min' }, grade: { at: '/name', names: { Low: 'low grade' } } } },
  },
  parts: { c: { as: 'chart.line', of: 'flow', x: 'h', y: 'q', referenceLines } },
  layout: { kind: 'grid', items: ['c'] },
} as unknown as Board);
const errors = (b: Board) => validateBoard(b).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
const drawn = async (lines: unknown[], down?: string[]) => {
  const b = board(lines);
  expect(errors(b)).toEqual([]);
  const doc = await resolveDocument(toViewDocument(b, { keysOf: () => [] }) as GridView, [plant(down)]) as ResolvedGridView;
  const { widget } = doc.items[0] as { widget: Parameters<typeof NodeFrame>[0]['widget'] };
  renderToStaticMarkup(createElement(NodeFrame, { widget, nodeId: 'c', now: 0 } as Parameters<typeof NodeFrame>[0]));
  return { lines: (given.spec as { options: { referenceLines: unknown[] } }).options.referenceLines, quality: widget.quality };
};

describe('a reference line that reads its value', () => {
  it('is one line for one item, with its label from the item', async () => {
    expect((await drawn([{ of: 'limits[A]', value: { field: 'max' }, label: '{{name}} {{max}}', style: 'dashed' }])).lines).toEqual([{ value: 5, label: 'Low 5.0', style: 'dashed' }]);
    expect((await drawn([{ of: 'limits[A]', value: { field: 'min' }, axis: 'x' }])).lines).toEqual([{ value: 1, axis: 'x' }]);
  });

  it('is a line per item for a list, among the lines written in place, and takes nothing else from the item', async () => {
    const { lines } = await drawn([{ value: 2 }, { of: 'limits', value: { field: 'max' }, label: '{{key}} {{grade}}', style: 'dotted', color: '#123456' }, { value: 3 }]);
    expect(lines).toEqual([{ value: 2 }, { value: 5, label: 'A low grade', style: 'dotted', color: '#123456' }, { value: 9, label: 'B High', style: 'dotted', color: '#123456' }, { value: 3 }]);
    expect((await drawn([{ of: 'limits', value: { field: 'max' } }])).lines).toEqual([{ value: 5 }, { value: 9 }]);
  });

  it('is one line of a field computed over a list', async () => {
    expect((await drawn([{ of: 'flow', value: { field: 'mean' }, label: 'Mean' }])).lines).toEqual([{ value: 6, label: 'Mean' }]);
  });

  it('is not drawn while its value cannot be read, and the chart says so', async () => {
    for (const of of ['limits', 'limits[A]']) {
      const { lines, quality } = await drawn([{ value: 2 }, { of, value: { field: 'max' } }], ['/limits']);
      expect(lines).toEqual([{ value: 2 }]);
      expect(Object.values(quality)).toContain('disconnected');
      expect(quality.data).toBe('live');
    }
  });

  it('is refused half written', () => {
    const one = (line: unknown) => errors(board([line]))[0];
    expect(one({ value: { field: 'max' } })).toMatch(/^\/parts\/c\/referenceLines\/0\/of: /);
    expect(one({ of: 'limits', value: 5 })).toMatch(/^\/parts\/c\/referenceLines\/0\/value: /);
    expect(one({ of: 'limits', value: { field: 'max', op: 'x' } })).toMatch(/^\/parts\/c\/referenceLines\/0\/value: /);
    expect(one({ of: 'nowhere', value: { field: 'max' } })).toMatch(/^\/parts\/c\/referenceLines\/0\/of: /);
    expect(one({ of: 'limits', value: { field: 'max' }, dash: 'x' })).toContain('"dash" is not a field');
    expect(one({ of: 'flow', value: { field: 'mean' }, label: '{{q}}' })).toMatch(/^\/parts\/c\/referenceLines\/0\/label: /);
  });
});
