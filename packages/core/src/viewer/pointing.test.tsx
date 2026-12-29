import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CanvasView, GridView } from '../view-document';
import { ViewerPage } from './ViewerPage';

// The canvas as the real viewer lays it out: a view of a known size, its overlays drawn, its transform handed over.
const seen = vi.fn();
vi.mock('@canvas-kit/viewer', async () => {
  const { useEffect } = await import('react');
  return {
    Viewer: (props: { overlays: { id: string; content: React.ReactNode; summary?: unknown }[]; onViewportResize?: (size: { width: number; height: number }) => void }) => {
      seen(props);
      const { onViewportResize } = props;
      useEffect(() => onViewportResize?.({ width: 1000, height: 800 }), [onViewportResize]);
      return <div role="region">{props.overlays.map(o => <div key={o.id}>{o.content}</div>)}</div>;
    },
  };
});
const last = () => seen.mock.lastCall![0] as { transform: { x: number; y: number; scale: number }; onTransformChange: (t: object) => void; overlays: { id: string; summary?: unknown }[] };

const canvas: CanvasView = {
  kind: 'canvas',
  background: { image: { src: 'plan.svg', width: 1000, height: 800 } },
  nodes: ['pump/P1', 'pump/P2', 'valve'].map((id, i) => ({ id, x: 100 + i * 200, y: 100, width: 100, height: 50, anchored: false, widget: { type: 'element:u-board-marker', props: { tone: 'ok' } } })),
  connectors: [],
};
const grid: GridView = { kind: 'grid', items: ['pump', 'valve', 'tank'].map(id => ({ id, widget: { type: 'status' } })) };

const pointed = () => [...document.querySelectorAll<HTMLElement>('[data-pointed]')];
const faded = () => document.querySelectorAll('[data-faded]').length;

describe('pointing at parts', () => {
  const scrolled: string[] = [];
  const original = Element.prototype.scrollIntoView;
  beforeEach(() => {
    scrolled.length = 0;
    Element.prototype.scrollIntoView = function (this: Element) { scrolled.push((this as HTMLElement).dataset.itemId ?? ''); };
  });
  afterEach(() => { Element.prototype.scrollIntoView = original; seen.mockClear(); });

  it('rings and labels the parts named, fades the others, and leaves no trace when it ends', async () => {
    const { rerender } = render(<ViewerPage document={grid} adapters={[]} pointAt={{ parts: [{ id: 'valve', label: '1' }] }} />);
    await waitFor(() => expect(pointed()).toHaveLength(1));
    expect(pointed()[0]!.closest('[data-item-id]')!.getAttribute('data-item-id')).toBe('valve');
    expect(screen.getByText('1').hasAttribute('data-pointed-label')).toBe(true);
    expect(faded()).toBe(2);
    await waitFor(() => expect(scrolled).toEqual(['valve']));
    rerender(<ViewerPage document={grid} adapters={[]} />);
    expect(pointed()).toEqual([]);
    expect(faded()).toBe(0);
  });

  it('takes a part’s id for every one it makes per item, and passes over one the board does not draw', async () => {
    render(<ViewerPage document={canvas} adapters={[]} pointAt={{ parts: [{ id: 'pump' }, { id: 'gone' }], dim: false }} />);
    await waitFor(() => expect(pointed().map(part => part.dataset.nodeId)).toEqual(['pump/P1', 'pump/P2']));
    expect(faded()).toBe(0);
  });

  it('brings all of them into view on a canvas, and puts the view back when it ends', async () => {
    const { rerender } = render(<ViewerPage document={canvas} adapters={[]} />);
    await waitFor(() => expect(seen).toHaveBeenCalled());
    await waitFor(() => expect(last().transform.scale).not.toBe(1));
    const fitted = last().transform;
    rerender(<ViewerPage document={canvas} adapters={[]} pointAt={{ parts: [{ id: 'pump' }] }} />);
    // 100 … 400 across: the middle of the two is in the middle of the view.
    await waitFor(() => expect(last().transform.x + 250 * last().transform.scale).toBeCloseTo(500));
    expect(last().transform.scale).toBeGreaterThan(fitted.scale);
    rerender(<ViewerPage document={canvas} adapters={[]} pointAt={null} />);
    await waitFor(() => expect(last().transform).toEqual(fitted));
  });

  it('moves the view once — not again for the same words, and not back once the reader has moved it', async () => {
    const at = () => ({ parts: [{ id: 'valve' }] });
    const { rerender } = render(<ViewerPage document={canvas} adapters={[]} pointAt={at()} />);
    await waitFor(() => expect(last().transform.scale).toBeGreaterThan(1));
    const own = { x: 7, y: 8, scale: 1.5 };
    last().onTransformChange(own);
    await waitFor(() => expect(last().transform).toEqual(own));
    rerender(<ViewerPage document={canvas} adapters={[]} pointAt={at()} />);
    rerender(<ViewerPage document={canvas} adapters={[]} pointAt={null} />);
    expect(last().transform).toEqual(own);
  });

  it('leaves the view where it is when asked to, and keeps a marker pointed at a part of the page', async () => {
    const { rerender } = render(<ViewerPage document={canvas} adapters={[]} />);
    await waitFor(() => expect(last().transform.scale).not.toBe(1));
    const fitted = last().transform;
    expect(last().overlays.every(o => o.summary)).toBe(true);
    rerender(<ViewerPage document={canvas} adapters={[]} pointAt={{ parts: [{ id: 'valve' }], reveal: false }} />);
    expect(last().transform).toEqual(fitted);
    expect(last().overlays.map(o => [o.id, o.summary !== undefined])).toEqual([['pump/P1', true], ['pump/P2', true], ['valve', false]]);
  });
});
