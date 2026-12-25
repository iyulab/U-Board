import { getObjectBounds, measureTextWidth } from '@canvas-kit/core';
import { captionBox } from '../caption-geometry.js';
import { sizedNodes } from '../node-size.js';
import type { CanvasView } from '../view-document.js';
import { decorationObjects } from '../renderer/decoration-drawing.js';

/** Fitting a document into view: space (CSS px) kept clear around it, and never magnified past its
 * natural size — a small board stays legible at 1:1 instead of blowing its widgets and a raster
 * background up to fill the screen; a large one shrinks to fit. Shared by the viewer and the editor
 * so a board opens framed the same way in both. */
export const DOCUMENT_FIT_OPTIONS = { padding: 16, maxScale: 1 };

/** The room kept clear around a document in view: none around a canvas that says its size — its margins are its own. */
export function documentPadding(doc: Pick<CanvasView, 'size'>): number {
  return doc.size ? 0 : DOCUMENT_FIT_OPTIONS.padding;
}

/** An axis-aligned rect in the document's own (scene) coordinates. */
export interface DocumentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The region a viewer has to show for the whole document to be visible: the canvas's own size where the board
 * says one, the background image's rect, grown to take in every node (at its default footprint when it has no size of its own) and
 * decoration (a text decoration by its rendered text box — anchor and background included — as the canvas draws it).
 * `null` when the document has nothing to show.
 */
export function documentExtent(doc: CanvasView): DocumentRect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const include = (x: number, y: number, width = 0, height = 0) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, y + height);
  };

  if (doc.size) include(0, 0, doc.size.width, doc.size.height);
  const image = doc.background.image;
  if (image) include(0, 0, image.width, image.height);
  for (const node of sizedNodes(doc)) {
    include(node.x, node.y, node.width, node.height);
    if (node.caption) {
      const caption = captionBox(node, (text, size) => measureTextWidth({ type: 'text', x: 0, y: 0, text, fontSize: size }));
      include(caption.x, caption.y, caption.width, caption.height);
    }
  }
  for (const shape of doc.decorations ?? []) {
    for (const object of decorationObjects(shape, doc.appearance)) {
      const box = getObjectBounds(object);
      include(box.x, box.y, box.width, box.height);
    }
  }

  if (minX === Infinity) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
