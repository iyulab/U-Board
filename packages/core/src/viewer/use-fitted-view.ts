import { useCallback, useEffect, useRef, useState } from 'react';
import { fitTransform, zoomAt } from '@canvas-kit/core';
import type { Transform, Size } from '@canvas-kit/core';
import { DOCUMENT_FIT_OPTIONS, type DocumentRect } from './document-extent.js';

const IDENTITY: Transform = { x: 0, y: 0, scale: 1 };
// canvas-kit's own default zoom bounds — the wheel, the zoom controls and a fit all stay within them.
const MIN_SCALE = 0.1;
const MAX_SCALE = 10;
// One press of a zoom control.
const ZOOM_STEP = 1.25;

export interface FittedView {
  /** The transform to render with (pass it to a controlled canvas-kit Viewer/KonvaDesigner). */
  transform: Transform;
  /** Fits `rect` into view (`padding`: the room kept clear around it, px) and keeps it fitted as the viewport resizes, until the user moves the
   * view. `null` (nothing to show) leaves the view as it is. */
  fitTo(rect: DocumentRect | null, padding?: number): void;
  /** Brings `rect` into view, magnified up to twice — a part a board points at. Ends following, like a user move. */
  focusOn(rect: DocumentRect): void;
  /** Brings `rect` into view for a while, as `focusOn` does: `release` puts the view back as it was — unless the user has moved it since. */
  glanceAt(rect: DocumentRect): void;
  release(): void;
  /** Wire to the canvas's `onViewportResize`. */
  onViewportResize(size: Size): void;
  /** Wire to the canvas's `onTransformChange` — a pan or zoom by the user, which ends following. */
  onUserTransform(transform: Transform): void;
  /** One zoom step in or out around the middle of the view — the keyboard-operable counterpart of
   * the wheel. Like any user move, it ends following. */
  zoomIn(): void;
  zoomOut(): void;
  /** Whether a step is still possible before the zoom bounds. */
  canZoomIn: boolean;
  canZoomOut: boolean;
}

/**
 * Owns a view transform that keeps a target rect fitted (shrunk to fit, never magnified —
 * `DOCUMENT_FIT_OPTIONS` — unless `magnify`, for a view whose box is sized to the rect: a grid's canvas cell) as the
 * viewport resizes — a window resized, a tablet rotated, a panel
 * dragged — until the user pans or zooms; from then on the view is theirs until the next fit.
 */
export function useFittedView({ magnify = false }: { magnify?: boolean } = {}): FittedView {
  const [transform, setTransform] = useState<Transform>(IDENTITY);
  const viewportRef = useRef<Size | null>(null);
  const targetRef = useRef<DocumentRect | null>(null);
  const paddingRef = useRef(DOCUMENT_FIT_OPTIONS.padding);
  // A part brought into view before the viewport had a size — the board's first drawing can ask, a moment before the view
  // that shows it has been measured. It is brought into view as soon as the size is known, and a later fit drops it.
  const focusedRef = useRef<DocumentRect | null>(null);

  // The view a glance left, to be put back: what it was fitted to, or where the user had it.
  const heldRef = useRef<{ target: DocumentRect | null; transform: Transform } | null>(null);
  const transformRef = useRef(transform);
  useEffect(() => {
    transformRef.current = transform;
  });

  const applyFit = useCallback(() => {
    const viewport = viewportRef.current;
    const target = targetRef.current;
    if (!viewport || !target) return;
    setTransform(fitTransform(viewport, target, { ...DOCUMENT_FIT_OPTIONS, padding: paddingRef.current, minScale: MIN_SCALE, ...(magnify && { maxScale: MAX_SCALE }) }));
  }, [magnify]);

  const fitTo = useCallback((rect: DocumentRect | null, padding: number = DOCUMENT_FIT_OPTIONS.padding) => {
    targetRef.current = rect;
    paddingRef.current = padding;
    focusedRef.current = null;
    heldRef.current = null;
    applyFit();
  }, [applyFit]);

  const focusIn = useCallback((viewport: Size, rect: DocumentRect) => {
    targetRef.current = null;
    focusedRef.current = null;
    setTransform(fitTransform(viewport, rect, { padding: 48, maxScale: 2, minScale: MIN_SCALE }));
  }, []);

  const show = useCallback((rect: DocumentRect) => {
    const viewport = viewportRef.current;
    if (viewport) focusIn(viewport, rect);
    else focusedRef.current = rect;
  }, [focusIn]);

  const focusOn = useCallback((rect: DocumentRect) => {
    heldRef.current = null;
    show(rect);
  }, [show]);

  const glanceAt = useCallback((rect: DocumentRect) => {
    heldRef.current ??= { target: targetRef.current, transform: transformRef.current };
    show(rect);
  }, [show]);

  const release = useCallback(() => {
    const held = heldRef.current;
    if (!held) return;
    heldRef.current = null;
    focusedRef.current = null;
    targetRef.current = held.target;
    if (held.target) applyFit();
    else setTransform(held.transform);
  }, [applyFit]);

  const onViewportResize = useCallback((size: Size) => {
    viewportRef.current = size;
    const focused = focusedRef.current;
    if (focused) focusIn(size, focused);
    else applyFit();
  }, [applyFit, focusIn]);

  const onUserTransform = useCallback((next: Transform) => {
    targetRef.current = null;
    heldRef.current = null;
    setTransform(next);
  }, []);

  const zoomBy = useCallback((factor: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    targetRef.current = null;
    heldRef.current = null;
    setTransform(current =>
      zoomAt(current, { x: viewport.width / 2, y: viewport.height / 2 }, factor, { minScale: MIN_SCALE, maxScale: MAX_SCALE })
    );
  }, []);
  const zoomIn = useCallback(() => zoomBy(ZOOM_STEP), [zoomBy]);
  const zoomOut = useCallback(() => zoomBy(1 / ZOOM_STEP), [zoomBy]);

  return {
    transform,
    fitTo,
    focusOn,
    glanceAt,
    release,
    onViewportResize,
    onUserTransform,
    zoomIn,
    zoomOut,
    canZoomIn: transform.scale < MAX_SCALE,
    canZoomOut: transform.scale > MIN_SCALE,
  };
}
