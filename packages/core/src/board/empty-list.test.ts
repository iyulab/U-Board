import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Adapter, ResolvedBinding } from '../adapter.js';
import { resolveDocument, type ResolvedGridView } from '../resolve-document.js';
import { GridBoard } from '../renderer/grid-board.js';
import { toCanvasKit } from '../renderer/to-canvas-kit.js';
import type { CanvasView, GridView } from '../view-document.js';
import { toViewDocument } from './picture.js';
import type { Board } from './types.js';
import { validateBoard } from './validate.js';

const board = (part: Record<string, unknown>, layout: unknown = { kind: 'grid', items: ['t', 'm'] }): Board => ({
  data: { alarms: { from: 'plant', path: '/alarms', list: '/value', key: 'id', fields: { id: {}, log: { items: { at: {} } } } }, site: { from: 'plant', path: '/site', fields: { name: {} } } },
  parts: { t: { as: 'table', of: 'alarms', ...part }, m: { as: 'label', title: 'after' } },
  layout,
} as unknown as Board);
const errors = (b: Board) => validateBoard(b).filter(i => !i.hint).map(i => i.at);
const plant = (answer: ResolvedBinding): Adapter => ({ id: 'plant', resolve: async () => answer });
const hidden = async (part: Record<string, unknown>, answer: ResolvedBinding) => {
  const doc = await resolveDocument(toViewDocument(board(part), { keysOf: () => [] }) as GridView, [plant(answer)]);
  return (doc as ResolvedGridView).items.map(i => 'hidden' in i && i.hidden === true);
};

describe('a part left out while its list has no items', () => {
  it('is hidden when the source answers with none, and only then', async () => {
    expect(await hidden({ empty: false }, { value: [], quality: 'live' })).toEqual([true, false]);
    expect(await hidden({ empty: false }, { value: [{ id: 'A' }], quality: 'live' })).toEqual([false, false]);
    expect(await hidden({}, { value: [], quality: 'live' })).toEqual([false, false]);
  });

  it('stays when the list could not be read, or is only the last one known', async () => {
    expect(await hidden({ empty: false }, { value: null, quality: 'disconnected', reason: 'transport' })).toEqual([false, false]);
    expect(await hidden({ empty: false }, { value: [], quality: 'stale', reason: 'transport' })).toEqual([false, false]);
    expect(await hidden({ empty: false }, { value: [], quality: 'stale', reason: 'lagging' })).toEqual([false, false]);
  });

  it('reads a chart’s list, and the list inside a picked item', async () => {
    expect(await hidden({ as: 'chart.bar', x: 'id', y: 'id', empty: false }, { value: [], quality: 'live' })).toEqual([true, false]);
    const inner = board({ of: 'alarms[A].log', empty: false });
    expect(errors(inner)).toEqual([]);
    expect(await hidden({ of: 'alarms[A].log', empty: false }, { value: [], quality: 'live' })).toEqual([true, false]);
  });

  it('is not drawn on a canvas, nor is a link to it — unless an editor asks for it', async () => {
    const b = board({ empty: false }, { kind: 'canvas', size: [400, 300], place: { t: [0, 0, 100, 100], m: [200, 0, 100, 40] }, links: { l: { from: 't', to: 'm' } } });
    const doc = await resolveDocument(toViewDocument(b, { keysOf: () => [] }) as CanvasView, [plant({ value: [], quality: 'live' })]);
    const drawn = toCanvasKit(doc);
    expect(drawn.overlays.map(o => o.id)).toEqual(['m']);
    const objects = drawn.scene.getObjects().length;
    const all = toCanvasKit(doc, { showHidden: true });
    expect(all.overlays.map(o => o.id)).toContain('t');
    expect(all.scene.getObjects().length).toBeGreaterThan(objects);
  });

  it('gives its place in a grid to the items after it, which keep their own index', async () => {
    const doc = await resolveDocument(toViewDocument(board({ empty: false }), { keysOf: () => [] }) as GridView, [plant({ value: [], quality: 'live' })]) as ResolvedGridView;
    const seen: number[] = [];
    const drawn = (showHidden: boolean) => {
      seen.length = 0;
      return renderToStaticMarkup(createElement(GridBoard, { doc, ariaLabel: 'b', now: 0, showHidden, renderCell: (_item, frame, index) => { seen.push(index); return frame; } }));
    };
    expect(drawn(false)).not.toContain('data-item-id="t"');
    expect(seen).toEqual([1]);
    expect(drawn(true)).toContain('data-item-id="t"');
    expect(seen).toEqual([0, 1]);
  });

  it('shows words in its place, while the list is known to have no items', async () => {
    const words = async (part: Record<string, unknown>, answer: ResolvedBinding) => {
      const doc = await resolveDocument(toViewDocument(board(part), { keysOf: () => [] }) as GridView, [plant(answer)]) as ResolvedGridView;
      const item = doc.items[0] as { hidden?: true; widget: { props: { data?: unknown; options?: { empty?: unknown } } } };
      expect(item.hidden).toBeUndefined();
      return item.widget.props.options?.empty;
    };
    const kinds: Record<string, unknown>[] = [{ as: 'table' }, { as: 'list' }, { as: 'bar-list', label: 'id', value: 'id' }, { as: 'status-grid', label: 'id', value: 'id' }, { as: 'chart.line', x: 'id', y: 'id' }];
    for (const kind of kinds) {
      expect(errors(board({ ...kind, empty: 'No alarms' }))).toEqual([]);
      expect(await words({ ...kind, empty: 'No alarms' }, { value: [], quality: 'live' })).toBe('No alarms');
      // the list last known had none: the words stand, and the part's mark says the source is away
      expect(await words({ ...kind, empty: true }, { value: [], quality: 'stale', reason: 'transport' })).toBe(true);
      // not known is not empty
      expect(await words({ ...kind, empty: 'No alarms' }, { value: null, quality: 'disconnected', reason: 'transport' })).toBeUndefined();
    }
  });

  it('takes no words on a part that shows none', () => {
    const own = { ...board({ as: 'element', element: 'e', bind: { rows: 'id' }, empty: 'none' }), elements: { e: { template: '<div></div>', props: { rows: 'list' } } } } as unknown as Board;
    expect(validateBoard(own).filter(i => i.at === '/parts/t/empty').map(i => i.message).join()).toMatch(/shows no words/);
  });

  it('is refused where there is no list to be empty', () => {
    expect(errors(board({ empty: false }))).toEqual([]);
    for (const part of [{ empty: '' }, { empty: 0 }, { empty: 'No {{id}}' }, { empty: false, as: 'stat', of: 'alarms[A]', show: 'id' }, { empty: false, as: 'stat', of: 'site', show: 'name' }, { empty: false, as: 'label', of: undefined, title: 'x' }]) {
      expect(errors(board(part))).toContain('/parts/t/empty');
    }
    expect(errors(board({ empty: false, as: 'label', of: undefined, each: 'alarms', title: '{{id}}' }))).toContain('/parts/t/empty');
  });
});
