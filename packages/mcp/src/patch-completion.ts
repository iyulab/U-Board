import { applyJsonPatch, getByPointer } from '@iyulab/u-board/domain';

/** The sections of a board that hold things by name. One that is not in the document yet holds nothing. */
const SECTIONS = ['/statuses', '/symbols', '/elements', '/variables', '/data', '/presets', '/layout/place', '/layout/shapes', '/layout/links'];

/**
 * The patch a writer meant, in words JSON Patch takes. A new board has no `/data` yet, so `add /data/pumps` is refused by the
 * letter of RFC 6902, and so is `replace` of a member that is not there; either cost a round trip in which nothing was drawn.
 * One operation stays one operation, so an error still names the writer's own. Anything else is left for applying to refuse.
 */
export function completePatch(document: unknown, patch: unknown): unknown {
  if (!Array.isArray(patch)) return patch;
  let current = document;
  const completed: unknown[] = [];
  for (const [i, operation] of patch.entries()) {
    const next = complete(current, operation);
    completed.push(next);
    try {
      current = applyJsonPatch(current, [next]);
    } catch {
      return [...completed, ...patch.slice(i + 1)];
    }
  }
  return completed;
}

function complete(document: unknown, operation: unknown): unknown {
  const { op, path, value } = (operation ?? {}) as { op?: unknown; path?: unknown; value?: unknown };
  if ((op !== 'add' && op !== 'replace') || typeof path !== 'string' || value === undefined) return operation;
  const cut = path.lastIndexOf('/');
  const parent = path.slice(0, cut);
  const member = path.slice(cut + 1);
  if (cut < 0 || member === '') return operation;
  if (SECTIONS.includes(parent) && !holds(document, parent) && isObject(at(document, parent.slice(0, parent.lastIndexOf('/'))))) {
    return { op: 'add', path: parent, value: { [member.replace(/~1/g, '/').replace(/~0/g, '~')]: value } };
  }
  return op === 'replace' && isObject(at(document, parent)) && !holds(document, path) ? { op: 'add', path, value } : operation;
}

/** What a patch took out by setting a whole section over one that held more — the members gone, by section. */
export function overwritten(before: unknown, after: unknown, patch: unknown): Array<{ path: string; message: string }> {
  if (!Array.isArray(patch)) return [];
  const set = new Set(patch.filter(o => o?.op === 'add' || o?.op === 'replace').map(o => o.path as string));
  return [...SECTIONS, '/parts'].filter(section => set.has(section)).flatMap(section => {
    const [had, has] = [at(before, section), at(after, section)];
    if (!isObject(had) || !isObject(has)) return [];
    const gone = Object.keys(had).filter(key => !Object.hasOwn(has, key));
    return gone.length === 0 ? [] : [{
      path: section,
      message: `setting the whole of "${section}" took out what it held: ${gone.slice(0, 12).map(key => `"${key}"`).join(', ')}${gone.length > 12 ? ` and ${gone.length - 12} more` : ''} — if they were to stay, add them again, each at "${section}/<name>"`,
    }];
  });
}

function at(document: unknown, pointer: string): unknown {
  try {
    return getByPointer(document, pointer);
  } catch {
    return undefined;
  }
}
const holds = (document: unknown, pointer: string) => at(document, pointer) !== undefined;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
