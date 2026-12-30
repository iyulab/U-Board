// What an app decides for all its boards — what a state means and looks like, its own drawings, the reads of its data, the skin — laid
// over each board when it is opened. A board keeps its own copy, so it is whole wherever it goes; where the app opens it, the app's is
// what counts, and a change to it reaches the boards made before.

import { applyJsonPatch, deepEqual, getByPointer } from '../json-patch.js';
import type { Board } from './types.js';

/** What an app gives all its boards. Each status, symbol, element, preset and data read is the app's by its name, and so is each member
 *  of `board` — a skin as a whole. */
export interface BoardBase extends Partial<Pick<Board, 'statuses' | 'symbols' | 'elements' | 'presets' | 'data'>> {
  board?: Omit<NonNullable<Board['board']>, 'title'>;
  /** Places in what is given here that a board may say for itself, as JSON Pointers into the board (`/data/view/path`): the app's is what
   *  a board without a value of its own there has. */
  open?: readonly string[];
}

const SECTIONS = ['board', 'statuses', 'symbols', 'elements', 'presets', 'data'] as const;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const inPointer = (name: string) => name.replace(/~/g, '~0').replace(/\//g, '~1');

function valueAt(root: unknown, pointer: string): { value: unknown } | undefined {
  try {
    return { value: getByPointer(root, pointer) };
  } catch {
    return undefined;
  }
}

/** The places of a board that are the app's, as JSON Pointers: `/statuses/alarm`, `/elements/tank`, `/board/skin`. */
export function baseNames(base: BoardBase): string[] {
  return SECTIONS.flatMap(section => Object.keys(base[section] ?? {}).map(name => `/${section}/${inPointer(name)}`));
}

/** Whether `pointer` is a place that is the app's, or inside one — and not one it leaves open. */
export function isOfBase(base: BoardBase, pointer: string): boolean {
  const within = (at: string) => pointer === at || pointer.startsWith(`${at}/`);
  return baseNames(base).some(within) && !(base.open ?? []).some(within);
}

/**
 * `board` with what the app gives laid over it: a name of the app's has the app's value, whatever the board's copy says, but at the
 * places the app leaves open; everything else is the board's. A new board — the one given is not changed.
 */
export function withBase(board: Board, base: BoardBase): Board {
  if (!isObject(board)) return board;
  const own = board as unknown as Record<string, unknown>;
  const laid: Record<string, unknown> = { ...own };
  for (const section of SECTIONS) {
    if (base[section] !== undefined) laid[section] = { ...(isObject(own[section]) ? own[section] : {}), ...structuredClone(base[section]) };
  }
  return (base.open ?? []).reduce<Board>((now, path) => {
    const said = valueAt(board, path);
    if (said === undefined || !isObject(valueAt(now, path.slice(0, path.lastIndexOf('/')))?.value)) return now;
    return applyJsonPatch(now, [{ op: 'add', path, value: said.value }]);
  }, laid as unknown as Board);
}

/** The app's places where `board` says something else than the app — a copy the app has changed since, or a thing the board had under that
 *  name — which `withBase` puts the app's value over. A place the board says nothing at is not one of them. */
export function differsFromBase(board: Board, base: BoardBase): string[] {
  const laid = withBase(board, base);
  return baseNames(base).filter(at => {
    const said = valueAt(board, at);
    return said !== undefined && !deepEqual(said.value, valueAt(laid, at)?.value);
  });
}
