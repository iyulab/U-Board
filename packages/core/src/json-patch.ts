import { has as owns } from './portable.js';
/**
 * JSON Patch (RFC 6902) — a document changed by a list of operations, each naming where by a JSON Pointer
 * (RFC 6901). How a program changes one part of a board without sending it whole: `[{ "op": "replace",
 * "path": "/items/2/span", "value": 6 }]`. The patch applies entirely or not at all.
 */
export type JsonPatchOperation =
  | { op: 'add'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'replace'; path: string; value: unknown }
  | { op: 'move'; from: string; path: string }
  | { op: 'copy'; from: string; path: string }
  | { op: 'test'; path: string; value: unknown };

/** Why a patch did not apply: which operation (its index in the patch) and what was wrong. */
export class JsonPatchError extends Error {
  constructor(readonly index: number, message: string) {
    super(`operation ${index}: ${message}`);
    this.name = 'JsonPatchError';
  }
}

/** `document` with `patch` applied — a new value; `document` itself is not changed. Throws `JsonPatchError` when an
 *  operation is malformed, names a place that is not there, or a `test` fails. */
export function applyJsonPatch<T>(document: T, patch: unknown): T {
  if (!Array.isArray(patch)) throw new JsonPatchError(-1, 'expected an array of operations');
  let root: unknown = structuredClone(document);
  patch.forEach((operation, index) => {
    try {
      root = applyOperation(root, operation);
    } catch (error) {
      if (error instanceof JsonPatchError) throw error;
      throw new JsonPatchError(index, (error as Error).message);
    }
  });
  return root as T;
}

function applyOperation(root: unknown, operation: unknown): unknown {
  if (typeof operation !== 'object' || operation === null) throw new Error('expected an operation object');
  const { op, path, from } = operation as Record<string, unknown>;
  const has = (key: string) => owns(operation, key);
  const value = (operation as Record<string, unknown>).value;
  // A writer that nests the operation in its own first key — { "op": { "op": "add", … } } — sees only "path is
  // missing" and tries again the same way; say what it sent.
  if (typeof op === 'object' && op !== null && 'op' in op) {
    throw new Error('the operation is wrapped in "op" — write { "op": "add", "path": "/…", "value": … } itself, not { "op": { … } }');
  }
  if (typeof path !== 'string') {
    throw new Error(`expected "path", a JSON Pointer — this operation has ${Object.keys(operation).map(key => `"${key}"`).join(', ') || 'no fields'}; an operation is { "op", "path", "value" }`);
  }
  switch (op) {
    case 'add':
      if (!has('value')) throw new Error('"add" needs a "value"');
      return add(root, parsePointer(path), structuredClone(value));
    case 'remove':
      return remove(root, parsePointer(path)).root;
    case 'replace':
      if (!has('value')) throw new Error('"replace" needs a "value"');
      if (path === '') return structuredClone(value);
      replaceable(root, parsePointer(path));
      return replace(root, parsePointer(path), structuredClone(value));
    case 'move': {
      if (typeof from !== 'string') throw new Error('"move" needs "from", a JSON Pointer');
      if (path !== from && path.startsWith(`${from}/`)) throw new Error('cannot move a value into itself');
      const taken = remove(root, parsePointer(from));
      return add(taken.root, parsePointer(path), taken.value);
    }
    case 'copy':
      if (typeof from !== 'string') throw new Error('"copy" needs "from", a JSON Pointer');
      return add(root, parsePointer(path), structuredClone(get(root, parsePointer(from))));
    case 'test':
      if (!has('value')) throw new Error('"test" needs a "value"');
      if (!deepEqual(get(root, parsePointer(path)), value)) throw new Error(`test failed at ${path}`);
      return root;
    default:
      throw new Error(`unknown op ${JSON.stringify(op)} — expected add, remove, replace, move, copy or test`);
  }
}

/** A JSON Pointer's reference tokens, unescaped (`~1` is "/", `~0` is "~"). */
export function parsePointer(pointer: string): string[] {
  if (pointer === '') return [];
  if (!pointer.startsWith('/')) throw new Error(`"${pointer}" is not a JSON Pointer — it starts with "/"`);
  return pointer
    .slice(1)
    .split('/')
    .map(token => token.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** The value a pointer names in `root`. Throws when there is none. */
export function getByPointer(root: unknown, pointer: string): unknown {
  return get(root, parsePointer(pointer));
}

function get(root: unknown, tokens: string[]): unknown {
  let at: unknown = root;
  for (const [i, token] of tokens.entries()) {
    const where = () => `/${tokens.slice(0, i + 1).join('/')}`;
    if (Array.isArray(at)) {
      const index = arrayIndex(token, at.length - 1);
      if (index === undefined) throw new Error(`no item at ${where()}${listSize(at)}`);
      at = at[index];
    } else if (isObject(at)) {
      // "/" names a member whose key is empty — not the whole document, which is "".
      if (!owns(at, token)) throw new Error(`nothing at ${where()} — ${where() === '/' ? 'the whole document is the path "", not "/"' : membersOf(at, tokens.slice(0, i), token)}`);
      at = at[token];
    } else {
      throw new Error(`nothing at ${where()} — its parent is not an object or array`);
    }
  }
  return at;
}

/** What an object a pointer went into does have — a writer that guessed a member's place (a node's `props`, which are
 *  its widget's) sees where it is instead of only that it is not there. */
function membersOf(object: Record<string, unknown>, at: string[], missing: string): string {
  const keys = Object.keys(object);
  const here = at.length === 0 ? 'the document' : pointerOf(at);
  if (keys.length === 0) return `${here} is empty`;
  const MAX = 12;
  const listed = keys.slice(0, MAX).join(', ') + (keys.length > MAX ? `, … (${keys.length} in all)` : '');
  const inside = keys.find(key => isObject(object[key]) && !Array.isArray(object[key]) && owns(object[key] as object, missing));
  return `${here} has ${listed}${inside === undefined ? '' : `; "${missing}" is at ${pointerOf([...at, inside, missing])}`}`;
}

/** Throws unless there is a value to replace at `tokens` — saying, when only its last part is missing from an object,
 *  that "add" is what sets a member that is not there (a writer otherwise reads «nothing at» and tries "replace" again). */
function replaceable(root: unknown, tokens: string[]): void {
  try {
    get(root, tokens);
  } catch (error) {
    let parent: unknown;
    try {
      parent = get(root, tokens.slice(0, -1));
    } catch {
      throw error;
    }
    const key = tokens[tokens.length - 1];
    if (!Array.isArray(parent) && isObject(parent) && key !== '') {
      throw new Error(`${(error as Error).message} — "replace" changes a value that is there; to set one that is not, use "add"`);
    }
    throw error;
  }
}

function add(root: unknown, tokens: string[], value: unknown): unknown {
  if (tokens.length === 0) return value;
  let parent: unknown;
  try {
    parent = get(root, tokens.slice(0, -1));
  } catch (error) {
    // "add" makes the last part of its path only — a board without symbols takes "/symbols" before "/symbols/valve".
    throw new Error(`${(error as Error).message} — "add" makes only the last part of its path: add that first (an object {} or a list []), or add the whole of it at once`);
  }
  const key = tokens[tokens.length - 1];
  if (Array.isArray(parent)) {
    const index = key === '-' ? parent.length : arrayIndex(key, parent.length);
    if (index === undefined) throw new Error(`no place at index "${key}" of an array of ${parent.length}`);
    parent.splice(index, 0, value);
  } else if (isObject(parent)) {
    parent[key] = value;
  } else {
    throw new Error(`cannot add under ${pointerOf(tokens.slice(0, -1))} — it is not an object or array`);
  }
  return root;
}

/** The value at `tokens` (there — `replaceable` checked) made `value` where it stands: a member keeps its place
 *  among the others, as the document's text would. */
function replace(root: unknown, tokens: string[], value: unknown): unknown {
  const parent = get(root, tokens.slice(0, -1)) as Record<string, unknown> | unknown[];
  const key = tokens[tokens.length - 1];
  if (Array.isArray(parent)) parent[Number(key)] = value;
  else parent[key] = value;
  return root;
}

function remove(root: unknown, tokens: string[]): { root: unknown; value: unknown } {
  if (tokens.length === 0) throw new Error('cannot remove the whole document');
  const parent = get(root, tokens.slice(0, -1));
  const key = tokens[tokens.length - 1];
  if (Array.isArray(parent)) {
    const index = arrayIndex(key, parent.length - 1);
    if (index === undefined) throw new Error(`no item at ${pointerOf(tokens)}${listSize(parent)}`);
    return { root, value: parent.splice(index, 1)[0] };
  }
  if (isObject(parent) && owns(parent, key)) {
    const value = parent[key];
    delete parent[key];
    return { root, value };
  }
  // What the parent does have, as "replace" and "add" say — and that a refused patch saves nothing, so a writer whose
  // operation was not meant (a stray one at the end) knows to send the patch again without it.
  const members = isObject(parent) ? ` — ${membersOf(parent, tokens.slice(0, -1), key)}` : '';
  throw new Error(`nothing at ${pointerOf(tokens)}${members}; "remove" takes out a value that is there — if this operation was not meant, send the patch again without it`);
}

/** An array index token — digits, no leading zero — at most `max`. */
/** What a writer that named a missing index needs to see: how long the list is. */
function listSize(list: readonly unknown[]): string {
  return list.length === 0 ? ' — the list is empty' : ` — the list has ${list.length} item${list.length === 1 ? '' : 's'} (0–${list.length - 1})`;
}

function arrayIndex(token: string, max: number): number | undefined {
  if (!/^(0|[1-9][0-9]*)$/.test(token)) return undefined;
  const index = Number(token);
  return index <= max ? index : undefined;
}

function pointerOf(tokens: string[]): string {
  return tokens.map(t => `/${t.replace(/~/g, '~0').replace(/\//g, '~1')}`).join('');
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether two JSON values are the same, whatever order their members are in. */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, i) => deepEqual(item, b[i]));
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => owns(b, key) && deepEqual(a[key], b[key]));
  }
  return false;
}
