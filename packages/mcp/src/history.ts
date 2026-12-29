import type { Board } from '@iyulab/u-board/domain';

/** One revision of a board as it was kept: the board, when, and the words the writer gave for the change. */
export interface BoardRevision {
  revision: number;
  /** When it was kept, ISO 8601. */
  savedAt: string;
  /** Why it was changed, in the words of whoever asked — when the writer gave them. */
  reason?: string;
  document: Board;
}

/** A place in a board that two of its revisions hold differently. */
export interface BoardChange {
  /** "/parts/trend", "/layout/place/pump", "/data/readings": the entry, not the member of it. */
  path: string;
  change: 'added' | 'removed' | 'changed';
  /** Which members of the entry differ, when it is an object in both. */
  members?: string[];
}

/** The most revisions a store holds: enough to go back through a day's work, not a copy of a drawing for every key pressed. */
export const REVISION_LIMIT = 50;

type Entries = Record<string, unknown>;

const isObject = (value: unknown): value is Entries => typeof value === 'object' && value !== null && !Array.isArray(value);
const pointerKey = (key: string) => key.replace(/~/g, '~0').replace(/\//g, '~1');
/** The members either holds, in the order they are written. */
const keysOf = (a: Entries, b: Entries) => [...new Set([...Object.keys(a), ...Object.keys(b)])];

/** Whether two JSON values are the same, whatever order an object's members are written in. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, i) => same(value, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  return keysOf(a, b).every(key => Object.hasOwn(a, key) && Object.hasOwn(b, key) && same(a[key], b[key]));
}

/** The members of a board that hold named entries, each said on its own; every other member is said whole. */
const NAMED = new Set(['/board', '/statuses', '/symbols', '/elements', '/variables', '/data', '/presets', '/parts', '/layout', '/layout/place']);

/**
 * Where two revisions of a board differ, entry by entry: a part, a data read, a place on the canvas. Short enough to be read by a model
 * and to be told to a person — what an entry holds is read from the board itself.
 */
export function boardChanges(before: Board, after: Board): BoardChange[] {
  const changes: BoardChange[] = [];
  const compare = (at: string, a: Entries, b: Entries) => {
    for (const key of keysOf(a, b)) {
      const path = `${at}/${pointerKey(key)}`;
      const [was, is] = [a[key], b[key]];
      if (same(was, is)) continue;
      if (NAMED.has(path)) compare(path, isObject(was) ? was : {}, isObject(is) ? is : {});
      else if (was === undefined) changes.push({ path, change: 'added' });
      else if (is === undefined) changes.push({ path, change: 'removed' });
      else changes.push({ path, change: 'changed', ...(isObject(was) && isObject(is) && { members: keysOf(was, is).filter(member => !same(was[member], is[member])) }) });
    }
  };
  compare('', before as unknown as Entries, after as unknown as Entries);
  return changes;
}
