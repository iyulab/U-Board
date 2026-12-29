import { createContext, useContext, type CSSProperties } from 'react';
import type { BoardAppearance } from '../view-document.js';
import { drawingColor } from '../theme-colors.js';

/**
 * Parts a host points at for a moment — the ones an answer is about, the step of a tour. It is the host's and this screen's: nothing of
 * it is in the board, and it is over when the host takes it away.
 */
export interface Pointing {
  /** The parts, by id: `pump`, one of those a part makes per item (`pump/P1`), or — by the part's own id — all of them. One the board
   *  does not draw is passed over. */
  parts: readonly PointedPart[];
  /** Whether the other parts are faded meanwhile. Default true. */
  dim?: boolean;
  /** Whether the view moves to show them — a canvas to all of them, a grid to the first — and, on a canvas nobody has moved since, back when
   *  the pointing ends. Default true. */
  reveal?: boolean;
}

export interface PointedPart {
  id: string;
  /** A few characters shown at the part — "1", "Check first" — for the words beside the board to refer to. */
  label?: string;
}

/** Whether `part` is the one pointed at by `id`: itself, or one it makes per item. */
const isOf = (part: string, id: string) => part === id || part.startsWith(`${id}/`);

/** What `pointing` says of `part`, or undefined when it does not point at it. */
export function pointedAs(pointing: Pointing | null | undefined, part: string): PointedPart | undefined {
  return pointing?.parts.find(({ id }) => part === id) ?? pointing?.parts.find(({ id }) => isOf(part, id));
}

/** What the viewer's host points at, for the frames of the parts: a context, so that pointing draws no board again. */
export const PointingContext = createContext<Pointing | null>(null);

/** How a part is drawn while its viewer's host points: as one pointed at, as another faded behind them, or as ever. */
export function usePointed(part: string | undefined): { pointed?: PointedPart; faded: boolean } {
  const pointing = useContext(PointingContext);
  if (!pointing || pointing.parts.length === 0 || part === undefined) return { faded: false };
  const pointed = pointedAs(pointing, part);
  return { pointed, faded: pointed === undefined && pointing.dim !== false };
}

/** The scale of the view a part is drawn in, as a CSS variable: a ring and a label keep their size on the screen at any zoom. */
export const VIEW_SCALE = '--_ub-view-scale';
const onScreen = (px: number) => `calc(${px}px / var(${VIEW_SCALE}, 1))`;

/** The ring around a part pointed at — set off from the part, outside the ring a board itself marks one with. */
export function pointedRing(appearance: BoardAppearance | undefined, accent: string | undefined): CSSProperties {
  return { outline: `${onScreen(3)} solid ${drawingColor('accent', appearance ?? 'light', accent)}`, outlineOffset: onScreen(4) };
}

/** The label at a part pointed at: on its upper right corner — the mark that says how current a value is stands on the left. */
export function PointedLabel({ label, appearance }: { label: string; appearance: BoardAppearance | undefined }) {
  const dark = appearance === 'dark';
  return (
    <span
      data-pointed-label=""
      style={{
        position: 'absolute', top: 0, right: 0, zIndex: 2, pointerEvents: 'none', boxSizing: 'border-box',
        minWidth: 24, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center',
        padding: '2px 7px', borderRadius: 12, font: '700 13px/20px system-ui, sans-serif',
        background: dark ? '#f8fafc' : '#0f172a', color: dark ? '#0f172a' : '#f8fafc',
        transform: `scale(calc(1 / var(${VIEW_SCALE}, 1))) translate(12px, -14px)`, transformOrigin: 'top right',
      }}
    >
      {label}
    </span>
  );
}
