import { useCallback, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type WheelEvent } from 'react';
import { Viewer } from '@canvas-kit/viewer';
import { VIEW_SCALE } from './pointing.js';
import type { Transform } from '@canvas-kit/core';
import type { ResolvedCanvasView } from '../resolve-document.js';
import type { GridCanvasItem } from '../view-document.js';
import { sizedNodes } from '../node-size.js';
import { documentExtent, documentPadding } from '../viewer/document-extent.js';
import type { toCanvasKit } from './to-canvas-kit.js';
import { CELL_SCROLLER, revealInCell } from './reveal-in-cell.js';

export interface ScrolledCanvasProps {
  view: ResolvedCanvasView;
  drawn: ReturnType<typeof toCanvasKit>;
  scroll: NonNullable<GridCanvasItem['scroll']>;
  ariaLabel: string;
}

const NO_ROOM = { width: 0, height: 0 };

/**
 * A canvas as wide as its cell (as tall, scrolled across), the rest of it scrolled to: what is drawn stays readable however long it is.
 * The page's own scrolling moves it — a wheel, a finger, the bar, Page Down — and the view inside, which keeps the size of the cell,
 * draws the canvas at that place, so a long one costs no more than a short one. Dragging it and the arrow keys move it too. It does not
 * zoom. What stays (`fixed`) is a second view over the start of the same canvas, holding the parts that begin in it.
 */
export function ScrolledCanvas({ view, drawn, scroll: { along, fixed = 0 }, ariaLabel }: ScrolledCanvasProps) {
  const down = along === 'y';
  const scroller = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(NO_ROOM);
  const [offset, setOffset] = useState(0);

  const extentKey = JSON.stringify(documentExtent(view));
  const pad = documentPadding(view);
  const area = useMemo(() => {
    const extent = (JSON.parse(extentKey) as ReturnType<typeof documentExtent>) ?? { x: 0, y: 0, width: 1, height: 1 };
    return { x: extent.x - pad, y: extent.y - pad, width: extent.width + 2 * pad, height: extent.height + 2 * pad };
  }, [extentKey, pad]);
  const across = down ? room.width : room.height;
  const scale = across > 0 ? across / (down ? area.width : area.height) : 1;
  // What stays is counted from the canvas's own start — its corner, or what is drawn above it.
  const held = fixed > 0 ? fixed - (down ? area.y : area.x) : 0;
  const length = Math.max(0, (down ? area.height : area.width) - held) * scale;
  const start = { x: -area.x * scale, y: -area.y * scale };
  const at = (moved: number): Transform => ({ x: start.x - (down ? 0 : moved), y: start.y - (down ? moved : 0), scale });
  const current = at(held * scale + offset);

  const [staying, moving] = useMemo(() => {
    if (fixed <= 0) return [[], drawn.overlays];
    const first = new Set(sizedNodes(view).filter(node => (down ? node.y : node.x) < fixed).map(node => node.id));
    return [drawn.overlays.filter(o => first.has(o.id)), drawn.overlays.filter(o => !first.has(o.id))];
  }, [drawn.overlays, view, fixed, down]);

  // A drag or an arrow key asks for the canvas elsewhere: it is scrolled there. A zoom is not taken.
  const moveBy = (from: Transform, to: Transform) => {
    if (to.scale !== from.scale) return;
    if (down) scroller.current!.scrollTop -= to.y - from.y;
    else scroller.current!.scrollLeft -= to.x - from.x;
  };
  const onScroll = useCallback(() => setOffset(down ? scroller.current!.scrollTop : scroller.current!.scrollLeft), [down]);
  // The wheel is the page's here: it does not reach the view, which would offer to zoom.
  const keepWheel = useCallback((event: WheelEvent) => event.stopPropagation(), []);
  const wheelOverStaying = useCallback((event: WheelEvent) => {
    event.stopPropagation();
    if (!event.ctrlKey && !event.metaKey) scroller.current!.scrollBy({ top: down ? event.deltaY : 0, left: down ? 0 : event.deltaX });
  }, [down]);
  const onFocus = useCallback((event: FocusEvent) => {
    const part = event.target.closest('[data-node-id]');
    if (part) revealInCell(event.target === part || !part.contains(event.target) ? part : event.target);
  }, []);

  const bare = { '--ck-viewer-border': 'none', [VIEW_SCALE]: scale, touchAction: down ? 'pan-y' : 'pan-x' } as CSSProperties;
  const strip = held * scale;
  return (
    <>
      {held > 0 && (
        <div data-ub-cell-fixed="" style={{ position: 'absolute', top: 0, left: 0, width: down ? room.width : strip, height: down ? strip : room.height }} onWheelCapture={wheelOverStaying}>
          <Viewer scene={drawn.scene} overlays={staying} transform={at(0)} onTransformChange={next => moveBy(at(0), next)} ariaLabel={ariaLabel} style={bare} />
        </div>
      )}
      <div
        ref={scroller}
        {...{ [CELL_SCROLLER]: along }}
        onScroll={onScroll}
        onWheelCapture={keepWheel}
        onFocus={onFocus}
        style={{
          position: 'absolute',
          inset: 0,
          ...(down ? { top: strip, overflowX: 'hidden', overflowY: 'auto', scrollbarGutter: 'stable' } : { left: strip, overflowX: 'scroll', overflowY: 'hidden' }),
          display: 'flex',
          flexDirection: down ? 'column' : 'row',
        }}
      >
        <div style={{ position: 'sticky', top: 0, left: 0, flex: '0 0 100%', minWidth: 0, minHeight: 0 }}>
          <Viewer scene={drawn.scene} overlays={moving} transform={current} onTransformChange={next => moveBy(current, next)} onViewportResize={setRoom} ariaLabel={ariaLabel} style={bare} />
        </div>
        <div aria-hidden="true" style={{ flex: `0 0 ${Math.max(0, length - (down ? room.height : room.width))}px` }} />
      </div>
    </>
  );
}
