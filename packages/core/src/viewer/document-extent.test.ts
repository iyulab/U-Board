import { describe, it, expect } from 'vitest';
import { documentExtent, documentPadding } from './document-extent';
import { DEFAULT_NODE_HEIGHT } from '../layout-defaults';
import type { CanvasView } from '../view-document';

function doc(partial: Partial<CanvasView>): CanvasView {
  return { kind: 'canvas', background: {}, nodes: [], connectors: [], ...partial };
}

function node(id: string, x: number, y: number, size?: { width: number; height: number }) {
  return { id, x, y, ...size, anchored: false, widget: { type: 'uw-status' } };
}

describe('documentExtent', () => {
  it('is the canvas the board says it has, blank margins too — and what lies past it', () => {
    const size = { width: 1600, height: 900 };
    const node = (x: number) => ({ id: 'n', x, y: 100, width: 200, height: 100, anchored: false, widget: { type: 'stat', props: {} } });
    expect(documentExtent({ ...doc({}), size, nodes: [node(300)] })).toEqual({ x: 0, y: 0, ...size });
    expect(documentExtent({ ...doc({}), size, nodes: [node(1500)] })).toEqual({ x: 0, y: 0, width: 1700, height: 900 });
    expect(documentPadding({ ...doc({}), size })).toBe(0);
    expect(documentPadding(doc({}))).toBe(16);
  });

  it('is null for a document with nothing to show', () => {
    expect(documentExtent(doc({}))).toBeNull();
  });

  it('is the background image rect when the content lies on it', () => {
    const d = doc({
      background: { image: { src: 'bg.png', width: 1200, height: 800 } },
      nodes: [node('n1', 100, 100)],
    });
    expect(documentExtent(d)).toEqual({ x: 0, y: 0, width: 1200, height: 800 });
  });

  it('takes in a text decoration where its anchor puts it, with its background', () => {
    const d = doc({ decorations: [{ id: 't', type: 'text', x: 100, y: 100, text: 'Zone', fontSize: 10, anchor: 'bottom-end', background: '#fff' }] });
    const extent = documentExtent(d)!;
    expect(extent.x + extent.width).toBe(104);
    expect(extent).toMatchObject({ y: 86, height: 18 });
  });

  it('spans nodes at their default footprint when they carry no size of their own', () => {
    const d = doc({ nodes: [node('n1', 10, 20), node('n2', 300, 400, { width: 50, height: 60 })] });
    expect(documentExtent(d)).toEqual({ x: 10, y: 20, width: 340, height: 440 });
  });

  it('takes in a node’s caption under its box', () => {
    const d = doc({ nodes: [{ ...node('n1', 0, 0, { width: 40, height: 40 }), caption: 'a long device name' }] });
    const extent = documentExtent(d)!;
    expect(extent.y + extent.height).toBe(56); // 40 box + 4 gap + 12 caption
    expect(extent.x).toBeLessThan(0); // the name is wider than the box, centred on it
  });

  it('grows past the background to include content placed outside it', () => {
    const d = doc({
      background: { image: { src: 'bg.png', width: 400, height: 300 } },
      nodes: [node('n1', -50, 250)],
    });
    expect(documentExtent(d)).toEqual({ x: -50, y: 0, width: 450, height: 250 + DEFAULT_NODE_HEIGHT });
  });

  it('includes rect decorations and the text box of text decorations', () => {
    const d = doc({
      decorations: [
        { id: 'r', type: 'rect', x: 0, y: 0, width: 200, height: 100 },
        { id: 't', type: 'text', x: 500, y: 300, text: 'Line A' },
      ],
    });
    const extent = documentExtent(d)!;
    expect(extent).toMatchObject({ x: 0, y: 0 });
    // A text box hangs below its x/y (one 16px line at the default size) and to its right.
    expect(extent.height).toBe(300 + 16);
    expect(extent.width).toBeGreaterThan(500);
  });
});
