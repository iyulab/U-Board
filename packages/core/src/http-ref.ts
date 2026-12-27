/**
 * The HTTP connector's binding reference — what a board's request read (`path`) is drawn as — and how a response is
 * read with it. One reading for every place that answers such a binding: the server's resolve proxy, a page replaying
 * a recorded response, the data panel's look at a read. Two readers of one reference that disagree would show an author one value and a
 * viewer another.
 */

import { has } from './portable.js';
import { isEquality, isWhereValue, whereMatches, whereText, type WhereValue } from './where.js';
import type { ResolvedBinding } from './adapter.js';

/** One item of a list in the response, named by its fields rather than its place: the first element of the
 *  array at `list` (a JSON Pointer) whose fields equal every one in `where`. A source's list can come in
 *  another order, or with an item missing, from one read to the next — a position would then name another
 *  item, and show its value as live. */
export interface HttpRefItem {
  list: string;
  where: Record<string, WhereValue>;
  /** One level further in: the element of the list at `list` — a JSON Pointer read from the element found above —
   *  whose fields equal every one in `where`. The value is then read inside this one. It names an item of a list
   *  that sits inside an item, by its fields as well, so a reordering of the inner list cannot change which item
   *  is meant. Only an `item` takes it, and it takes no `inside` of its own. `valuePath` reads inside the inner element;
   *  `observedAtPath` still reads inside the outer one — the time is the item's, not its inner items'. */
  inside?: HttpRefInside;
}

/** The inner selector of an `HttpRefItem`: see `HttpRefItem.inside`. */
export interface HttpRefInside {
  list: string;
  where: Record<string, WhereValue>;
}

/** An HTTP connector binding's reference. */
export interface HttpRef {
  /** The request, relative to the connector's base URL — a path starting with a single `/`, with its query. */
  path: string;
  /** The list item the binding reads in, named by its fields. Absent: the whole response. */
  item?: HttpRefItem;
  /** Every element of a list whose fields equal every one in `where`, in the source's order — the rows a list or
   *  a table shows, kept to the part of a list it is about (one pollutant of a list of all of them). The value is
   *  that array, possibly empty; it takes neither `item` nor `valuePath`, and no `observedAtPath` — each row has a
   *  time of its own. */
  items?: HttpRefItem;
  /** What stands where the list does — `item`'s or `items`' `list`, else `valuePath` — is an object keyed by names, read as a
   *  list of its members: each an element with its name in `key` and, with `value`, the member itself in that field; without
   *  `value` the member is an object and the element holds its fields. */
  members?: HttpRefMembers;
  /** A JSON Pointer to the value, inside `item` when there is one, else inside the whole response. */
  valuePath?: string;
  /** A JSON Pointer to the time the source says its value was observed, read where `valuePath` is. Absent:
   *  the value counts as observed when the response was made, which a reader that has the response's headers
   *  takes from them, and else when it was read. */
  observedAtPath?: string;
  /** A JSON Pointer to the time the source says its value last changed, read where `observedAtPath` is. A time that is empty says
   *  nothing. Absent: when it changed is not known. */
  unchangedSincePath?: string;
  /** The IANA time zone (`Asia/Seoul`) the source writes times in when a time carries no offset of its own.
   *  Absent: such times are UTC. */
  timeZone?: string;
  /** How old the source's value may be and still be current, in seconds — as HTTP's `max-age` says of a
   *  response. A source that publishes on a schedule, and late, has values that are normally some minutes
   *  old: an hourly measurement published half an hour after the hour is up to ninety minutes old before the
   *  next one arrives. A value older than this, by the time the source says it observed it, is `lagging`.
   *  It also bounds how often the source is asked again: no sooner than an eighth of it. Absent: no limit. */
  maxAgeSeconds?: number;
  /** The time `{{now:…}}` in `path` stands for, for a source that is asked for the data of a given time
   *  (`base_date={{now:yyyyMMdd}}&base_time={{now:HHmm}}`) rather than for its latest. Each request takes the
   *  time it is sent, `delaySeconds` earlier — how long after its time the source publishes it — rounded down
   *  to a multiple of `stepSeconds` — how often it publishes — on `timeZone`'s clock. Absent: the time the
   *  request is sent, to the minute. See `requestPath`. */
  requestTime?: HttpRefRequestTime;
}

/** How an object's members are read as a list: see `HttpRef.members`. */
export interface HttpRefMembers {
  key: string;
  value?: string;
}

/** When a request's `{{now:…}}` is: see `HttpRef.requestTime`. */
export interface HttpRefRequestTime {
  /** How long after a time the source has its data (seconds, ≥ 0). Absent: 0. */
  delaySeconds?: number;
  /** How often the source has new data (seconds, > 0): the time is rounded down to a multiple of it, counted
   *  from midnight on `timeZone`'s clock. Absent: 60 — to the minute. */
  stepSeconds?: number;
}

/**
 * Whether `ref` is a well-formed HTTP connector reference.
 *
 * `path` is caller-controlled and the request carries the connector's credentials, so it must not be able
 * to move the request off the connector's origin. A path that does not start with a single `/` could
 * otherwise be parsed as URL authority — `"@attacker.example/"` appended to `https://plant.example.com`
 * yields `plant.example.com` as *userinfo* and `attacker.example` as the host, sending the owner's secret
 * to the caller's server.
 */
export function isHttpRef(ref: unknown): ref is HttpRef {
  if (!ref || typeof ref !== 'object' || Array.isArray(ref)) return false;
  const { path, item, items, members, valuePath, observedAtPath, unchangedSincePath, timeZone, maxAgeSeconds, requestTime } = ref as Record<string, unknown>;
  return (
    typeof path === 'string' &&
    path.startsWith('/') &&
    !path.startsWith('//') &&
    requestTimeProblem(path) === undefined &&
    (requestTime === undefined || isRequestTime(requestTime)) &&
    (item === undefined || isHttpRefItem(item)) &&
    (items === undefined || (isHttpRefItem(items) && (items as HttpRefItem).inside === undefined && item === undefined && valuePath === undefined && observedAtPath === undefined && unchangedSincePath === undefined)) &&
    (members === undefined || isMembers(members)) &&
    (valuePath === undefined || typeof valuePath === 'string') &&
    (observedAtPath === undefined || isPointer(observedAtPath)) &&
    (unchangedSincePath === undefined || isPointer(unchangedSincePath)) &&
    (timeZone === undefined || (typeof timeZone === 'string' && isTimeZone(timeZone))) &&
    (maxAgeSeconds === undefined || (typeof maxAgeSeconds === 'number' && Number.isFinite(maxAgeSeconds) && maxAgeSeconds > 0))
  );
}

/** A place in a request path for its time: `{{now:yyyyMMdd}}`, `{{now:HHmm}}` — the pattern made of `yyyy`
 *  `MM` `dd` `HH` `mm` and the separators `-` `.` `:` `_` `T`, so what fills it is only digits and those. */
const NOW_PLACE = /\{\{\s*now:((?:yyyy|MM|dd|HH|mm|[-.:_T])+)\s*\}\}/g;
const NOW_TOKEN = /yyyy|MM|dd|HH|mm/g;

/** Why `path` cannot be sent — a `{{` that is not a time place (`{{now:yyyyMMdd}}`) — or undefined. */
export function requestTimeProblem(path: string): string | undefined {
  // Only an opening `{{` is a place; a `}}` alone is text a query can hold (`?f={"a":{"b":1}}`).
  if (!path.replace(NOW_PLACE, '').includes('{{')) return undefined;
  return 'a request path takes only time places such as {{now:yyyyMMdd}} or {{now:HHmm}} (yyyy MM dd HH mm, with - . : _ T between)';
}

function isRequestTime(time: unknown): time is HttpRefRequestTime {
  if (!time || typeof time !== 'object' || Array.isArray(time)) return false;
  const { delaySeconds, stepSeconds, ...rest } = time as Record<string, unknown>;
  return (
    Object.keys(rest).length === 0 &&
    (delaySeconds === undefined || (typeof delaySeconds === 'number' && Number.isFinite(delaySeconds) && delaySeconds >= 0)) &&
    (stepSeconds === undefined || (typeof stepSeconds === 'number' && Number.isFinite(stepSeconds) && stepSeconds > 0))
  );
}

/** The request `ref` makes when sent at `now` (epoch ms): its `path` with each `{{now:…}}` filled in with the
 *  time `requestTime` names, read on `timeZone`'s clock (UTC when absent). A path without one is itself. */
export function requestPath(ref: Pick<HttpRef, 'path' | 'timeZone' | 'requestTime'>, now: number): string {
  if (!ref.path.includes('{{')) return ref.path;
  const delayMs = (ref.requestTime?.delaySeconds ?? 0) * 1000;
  const stepMs = (ref.requestTime?.stepSeconds ?? 60) * 1000;
  const instant = now - delayMs;
  // The wall clock written as if it were UTC, so a step counts from local midnight.
  const wall = instant + (ref.timeZone ? zoneOffset(instant, ref.timeZone) : 0);
  const at = new Date(Math.floor(wall / stepMs) * stepMs);
  const two = (n: number) => String(n).padStart(2, '0');
  const field: Record<string, string> = {
    yyyy: String(at.getUTCFullYear()).padStart(4, '0'),
    MM: two(at.getUTCMonth() + 1),
    dd: two(at.getUTCDate()),
    HH: two(at.getUTCHours()),
    mm: two(at.getUTCMinutes()),
  };
  return ref.path.replace(NOW_PLACE, (_, pattern: string) => pattern.replace(NOW_TOKEN, token => field[token]));
}

/**
 * Where a source that answers an error with success (HTTP 200) says so in its answer — a data source's
 * setting, not a binding's: the same for every request to it. Some public APIs answer a key they do not
 * accept, a query they reject or a spent quota with 200 and a status of their own in the body; read as data,
 * that answer only says the bound value is missing, and what the source said is lost.
 */
export interface SourceErrorField {
  /** A JSON Pointer to the status the source writes in its answer. */
  path: string;
  /** The values there that mean success. Absent: the source writes a status there only when it fails, so any
   *  value there is an error. */
  ok?: string[];
  /** A JSON Pointer to the source's words for the error. Absent: the status at `path` is the message. */
  messagePath?: string;
}

const SOURCE_ERROR_MESSAGE_LENGTH = 300;

/** Whether `field` is a well-formed `SourceErrorField`. */
export function isSourceErrorField(field: unknown): field is SourceErrorField {
  if (!field || typeof field !== 'object' || Array.isArray(field)) return false;
  const { path, ok, messagePath, ...rest } = field as Record<string, unknown>;
  return (
    Object.keys(rest).length === 0 &&
    isPointer(path) &&
    path !== '' &&
    (ok === undefined || (Array.isArray(ok) && ok.length > 0 && ok.every(v => typeof v === 'string'))) &&
    (messagePath === undefined || (isPointer(messagePath) && messagePath !== ''))
  );
}

/** What the source said went wrong in `body`, if `field` finds an error there — its message, or its status
 *  when it gives no message — else `undefined`. A status counts when it is a value: absent or `null` says
 *  nothing. Compared as text, so `0` and `"0"` are the same status. */
export function sourceErrorIn(body: unknown, field: SourceErrorField): string | undefined {
  const status = valueAtPath(body, field.path);
  if (!status.found || status.value === null || typeof status.value === 'object') return undefined;
  if (field.ok?.includes(String(status.value))) return undefined;
  const message = field.messagePath === undefined ? undefined : valueAtPath(body, field.messagePath);
  const words = message?.found && message.value !== null && typeof message.value !== 'object' ? String(message.value) : '';
  const text = words.trim() === '' ? String(status.value) : `${words.trim()} (${String(status.value)})`;
  return text.length > SOURCE_ERROR_MESSAGE_LENGTH ? `${text.slice(0, SOURCE_ERROR_MESSAGE_LENGTH)}…` : text;
}

function isPointer(path: unknown): path is string {
  return typeof path === 'string' && (path === '' || path.startsWith('/'));
}

function isNamingWhere(where: unknown): boolean {
  if (!where || typeof where !== 'object' || Array.isArray(where)) return false;
  const values = Object.values(where);
  return values.length > 0 && values.every(isWhereValue);
}

function isMembers(members: unknown): members is HttpRefMembers {
  if (!members || typeof members !== 'object' || Array.isArray(members)) return false;
  const { key, value, ...rest } = members as Record<string, unknown>;
  return Object.keys(rest).length === 0 && typeof key === 'string' && key !== '' && (value === undefined || (typeof value === 'string' && value !== '' && value !== key));
}

function isHttpRefItem(item: unknown): item is HttpRefItem {
  if (!item || typeof item !== 'object') return false;
  const { list, where, inside } = item as { list?: unknown; where?: unknown; inside?: unknown };
  if (!isPointer(list) || !isNamingWhere(where)) return false;
  if (inside === undefined) return true;
  // One level only: an inner selector has a list and a where, and nothing further in.
  if (!inside || typeof inside !== 'object' || Array.isArray(inside)) return false;
  const { list: innerList, where: innerWhere, ...rest } = inside as Record<string, unknown>;
  return Object.keys(rest).length === 0 && isPointer(innerList) && isNamingWhere(innerWhere);
}

/** The keys `path` names, in order. A path starting with `/` is an RFC 6901 JSON Pointer — the form the
 *  binding form writes, and the only one that can name a key containing a dot (`/@odata.count`) or a slash
 *  (`/a~1b`). `''` is the whole value. Anything else is the older dot-separated form (`value.0.Status`),
 *  still read so bindings saved before pointers keep resolving. */
function pathTokens(path: string): string[] {
  if (path === '') return [];
  if (!path.startsWith('/')) return path.split('.');
  return path.slice(1).split('/').map(token => token.replace(/~1/g, '/').replace(/~0/g, '~'));
}

/** Follows `path` through `value`, telling "the path ends at `null`/`undefined`" (a value the source sent)
 *  apart from "the path leads nowhere" (a response that does not contain what the binding addresses — an
 *  empty result set, a renamed field). Only the response's own keys count, and an array index is a plain
 *  decimal without leading zeros (RFC 6901 §4) — never an inherited property or the append token `-`. */
export function valueAtPath(value: unknown, path: string): { found: true; value: unknown } | { found: false } {
  let cursor = value;
  for (const token of pathTokens(path)) {
    if (Array.isArray(cursor)) {
      if (!/^(0|[1-9][0-9]*)$/.test(token) || Number(token) >= cursor.length) return { found: false };
      cursor = cursor[Number(token)];
    } else if (cursor && typeof cursor === 'object' && has(cursor, token)) {
      cursor = (cursor as Record<string, unknown>)[token];
    } else {
      return { found: false };
    }
  }
  return { found: true, value: cursor };
}

/** The element of `body`'s list that `item` names, and its place in this response — or `found: false`: no
 *  such list, or no element matches. A field matches when the source's value reads the same as the expected
 *  one (`"12"` and `12` are one id: sources are not consistent about the type of a code). */
export function findHttpRefItem(body: unknown, item: HttpRefItem): { found: true; value: unknown; index: number } | { found: false } {
  const list = valueAtPath(body, item.list);
  if (!list.found || !Array.isArray(list.value)) return { found: false };
  const index = indexOfItem(list.value, item.where);
  return index < 0 ? { found: false } : { found: true, value: list.value[index], index };
}

/** The lists made of objects' members, by the object and what its names and values are called — kept as long as the response is, so
 *  the parts of one read share a list and what is indexed of it. */
const memberLists = new WeakMap<object, Map<string, unknown[]>>();

/** The members of the object at `list` in `body`, as the elements of a list. */
function membersAt(body: unknown, list: string, { key, value }: HttpRefMembers): { ok: true; rows: unknown[] } | { ok: false; reason: 'address' | 'format'; message: string } {
  const found = valueAtPath(body, list);
  if (!found.found) return { ok: false, reason: 'address', message: `nothing at "${list}" in the response${elsewhere(body, list, v => typeof v === 'object' && v !== null && !Array.isArray(v))}` };
  const holder = found.value;
  if (holder === null) return { ok: true, rows: [] }; // as a list written `null` is: no items
  if (Array.isArray(holder)) return { ok: false, reason: 'format', message: `"${list}" is a list already — "members" is for an object keyed by names: leave it out` };
  if (typeof holder !== 'object') return { ok: false, reason: 'format', message: `"${list}" is a ${typeof holder}, not an object whose members are the items` };
  const called = JSON.stringify([key, value]);
  let made = memberLists.get(holder);
  if (made === undefined) memberLists.set(holder, (made = new Map()));
  let rows = made.get(called);
  if (rows === undefined) {
    rows = [];
    for (const [name, member] of Object.entries(holder)) {
      if (value !== undefined) rows.push({ [key]: name, [value]: member });
      else if (typeof member === 'object' && member !== null && !Array.isArray(member)) rows.push({ ...member, [key]: name });
      else return { ok: false, reason: 'format', message: `"${name}" of "${list}" is ${member === null ? 'null' : Array.isArray(member) ? 'a list' : `a ${typeof member}`}, not an object with fields — name the field such members go in: "members": { "value": "<field>" }` };
    }
    made.set(called, rows);
  }
  return { ok: true, rows };
}

/** A list at least this long is searched through an index; a shorter one is scanned, which costs less than building one. */
const INDEXED_FROM = 64;

/** The fields-to-first-index maps built for a list, by the fields they key on — kept as long as the response is. */
const itemIndexes = new WeakMap<unknown[], Map<string, { length: number; first: Map<string, number> }>>();

/** The place of the first element `where` names in `list`, or -1. A board that places a part for each of a thousand
 *  items asks for each item of one response in turn; scanning for every one is a million comparisons, so a long list is
 *  indexed once on the fields asked about. A response is read, not changed — but a list changed after it was indexed
 *  still answers as a scan would: a hit is checked against its element, and a miss is scanned for. */
function indexOfItem(list: unknown[], where: HttpRefItem['where']): number {
  // An index looks a value up by equality; a `where` that says another thing about a field is scanned for.
  if (list.length < INDEXED_FROM || !Object.values(where).every(isEquality)) return list.findIndex(element => matches(element, where));
  const fields = Object.keys(where).sort();
  const keyOf = (value: (field: string) => unknown) => JSON.stringify(fields.map(field => String(value(field))));
  let byFields = itemIndexes.get(list);
  if (byFields === undefined) itemIndexes.set(list, (byFields = new Map()));
  const fieldsKey = JSON.stringify(fields);
  let index = byFields.get(fieldsKey);
  if (index === undefined || index.length !== list.length) {
    const first = new Map<string, number>();
    list.forEach((element, i) => {
      if (element === null || typeof element !== 'object') return;
      const row = element as Record<string, unknown>;
      if (!fields.every(field => has(row, field) && row[field] !== undefined && row[field] !== null)) return;
      const key = keyOf(field => row[field]);
      if (!first.has(key)) first.set(key, i);
    });
    index = { length: list.length, first };
    byFields.set(fieldsKey, index);
  }
  const at = index.first.get(keyOf(field => where[field]));
  if (at !== undefined && matches(list[at], where)) return at;
  return list.findIndex(element => matches(element, where));
}

/** Whether a list element's fields equal every one in `where`, as `findHttpRefItem` compares them. */
function matches(element: unknown, where: HttpRefItem['where']): boolean {
  return (
    element !== null &&
    typeof element === 'object' &&
    Object.entries(where).every(([field, expected]) => {
      // A field the element lacks equals nothing: only a `not` keeps it.
      if (!has(element, field)) return isEquality(expected) ? false : whereMatches(undefined, expected);
      return whereMatches((element as Record<string, unknown>)[field], expected);
    })
  );
}

/** What reading a response with a reference gave: the value, when the source observed it (epoch ms), and
 *  whether that was longer ago than the reference's `maxAgeSeconds` allows at the read (`lagging` — the
 *  value is the source's latest, but the source is behind), and when the source says it last changed (`unchangedSince`, epoch ms) — or why it could not be read, in the words of
 *  `QualityReason`. `address`: the response does not contain what the reference points at. `format`: it
 *  does, in a form the reference cannot read. */
export type HttpRefReading =
  | { ok: true; value: unknown; observedAt: number; lagging: boolean; unchangedSince?: number }
  | { ok: false; reason: 'address' | 'format'; message: string };

/** How far ahead of the read a source's time may be and still count as the read's own — the two clocks
 *  are not the same clock. Further ahead, the time is not one the source could have observed yet. */
const CLOCK_TOLERANCE_MS = 5 * 60_000;

/**
 * Reads `body` — a response the source answered at `readAt` (epoch ms) — with `ref`: the list item, the
 * value, the time the source observed it, and whether that is older than `ref.maxAgeSeconds` allows at
 * `now` (the read, unless a read is being reused later). The observed time is the read's when `ref` names
 * none or the source leaves the named field empty (it said nothing about when); a time ahead of the read by
 * less than the clocks' tolerance is the read's too.
 */
export function readHttpRef(body: unknown, ref: HttpRef, readAt: number, now = readAt): HttpRefReading {
  const reading = readValueAndTime(body, ref, readAt);
  if (!reading.ok) return reading;
  const lagging = ref.maxAgeSeconds !== undefined && now - reading.observedAt > ref.maxAgeSeconds * 1000;
  return { ...reading, lagging };
}

/** A reading that found its value, as the binding's result: `live`, or `stale` for the cause `lagging`
 *  when the source's value is older than the reference allows — the value shown either way, with the time
 *  the source observed it. One place for what every reader of a reference (a server, a recording) reports. */
export function resolvedReading(reading: Extract<HttpRefReading, { ok: true }>): ResolvedBinding {
  const observedAt = new Date(reading.observedAt).toISOString();
  const changed = reading.unchangedSince !== undefined ? { unchangedSince: new Date(reading.unchangedSince).toISOString() } : {};
  return reading.lagging
    ? { value: reading.value, quality: 'stale', reason: 'lagging', observedAt, ...changed }
    : { value: reading.value, quality: 'live', observedAt, ...changed };
}

/** Where a pointer that found nothing would have found something — under a key one or two levels down, as with an answer wrapped in
 *  `{ "value": … }` — or, when nowhere, the names that are there. Said after a "not found", so the next try need not be a guess. */
function elsewhere(body: unknown, pointer: string, fits: (value: unknown) => boolean = () => true): string {
  const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isRecord(body)) return Array.isArray(body) ? ' — it is a list' : '';
  const escape = (key: string) => key.replace(/~/g, '~0').replace(/\//g, '~1');
  let level: Array<{ at: string; value: Record<string, unknown> }> = [{ at: '', value: body }];
  for (let depth = 0; depth < 2 && pointer !== ''; depth++) {
    level = level.flatMap(({ at, value }) => Object.entries(value).slice(0, 50).flatMap(([key, inner]) => (isRecord(inner) ? [{ at: `${at}/${escape(key)}`, value: inner }] : [])));
    for (const { at, value } of level) {
      const there = valueAtPath(value, pointer);
      if (there.found && fits(there.value)) return ` — there is one at "${at}${pointer}"`;
    }
  }
  const names = Object.keys(body);
  return names.length === 0 ? ' — it is empty' : ` — it holds ${names.slice(0, 8).map(n => `"${n}"`).join(', ')}${names.length > 8 ? ` and ${names.length - 8} more` : ''}`;
}

function readValueAndTime(
  answer: unknown,
  asked: HttpRef,
  readAt: number
): { ok: true; value: unknown; observedAt: number; unchangedSince?: number } | { ok: false; reason: 'address' | 'format'; message: string } {
  let body = answer;
  let ref = asked;
  if ((ref.valuePath || ref.item || ref.items || ref.members || ref.observedAtPath) && typeof body === 'string') {
    // Plain text has no fields: a path into it asks for a form the source does not answer in.
    return { ok: false, reason: 'format', message: 'the response is plain text, which a path cannot read into' };
  }
  if (ref.members) {
    const { members, ...rest } = ref;
    const list = ref.item?.list ?? ref.items?.list ?? ref.valuePath ?? '';
    const made = membersAt(body, list, members);
    if (!made.ok) return made;
    // Read on as if the source had sent the list: an item or the kept rows from the list itself, the whole of it as the value.
    if (rest.item) [body, ref] = [made.rows, { ...rest, item: { ...rest.item, list: '' } }];
    else if (rest.items) return { ok: true, value: made.rows.filter(element => matches(element, rest.items!.where)), observedAt: readAt };
    else return observed(made.rows, body, rest, readAt);
  }
  if (ref.items) {
    const { list, where } = ref.items;
    const rows = valueAtPath(body, list);
    // A source that writes an empty list as `null` has answered: no items — as the same list reads when nothing is asked of its items.
    if (rows.found && rows.value === null) return { ok: true, value: [], observedAt: readAt };
    if (!rows.found || !Array.isArray(rows.value)) return { ok: false, reason: 'address', message: `no list at "${list}" in the response${elsewhere(body, list, Array.isArray)}` };
    return { ok: true, value: rows.value.filter(element => matches(element, where)), observedAt: readAt };
  }
  let scope = body;
  let timeScope = body;
  if (ref.item) {
    const found = findHttpRefItem(body, ref.item);
    if (!found.found) {
      const where = Object.entries(ref.item.where).map(([field, expected]) => whereText(field, expected)).join(', ');
      return { ok: false, reason: 'address', message: `no item of "${asked.item!.list}" where ${where}` };
    }
    scope = found.value;
    timeScope = scope;
    if (ref.item.inside) {
      const within = findHttpRefItem(scope, ref.item.inside);
      if (!within.found) {
        const where = Object.entries(ref.item.inside.where).map(([field, expected]) => whereText(field, expected)).join(', ');
        return { ok: false, reason: 'address', message: `no item of "${ref.item.inside.list}" inside the item of "${asked.item!.list}" where ${where}` };
      }
      scope = within.value;
    }
  }
  const value = valueAtPath(scope, ref.valuePath ?? '');
  if (!value.found) return { ok: false, reason: 'address', message: `valuePath "${ref.valuePath}" not found in ${ref.item ? 'the item' : 'the response'}${elsewhere(scope, ref.valuePath ?? '')}` };
  return observed(value.value, timeScope, ref, readAt);
}

/** `value`, with the times `ref` says it was observed and last changed — read in `timeScope`. */
function observed(value: unknown, timeScope: unknown, ref: HttpRef, readAt: number): ReturnType<typeof readValueAndTime> {
  const seen = timeAt(timeScope, ref, 'observedAtPath', readAt);
  if (!seen.ok) return seen;
  const changed = timeAt(timeScope, ref, 'unchangedSincePath', readAt);
  if (!changed.ok) return changed;
  return { ok: true, value, observedAt: seen.time ?? readAt, ...(changed.time !== undefined ? { unchangedSince: changed.time } : {}) };
}

/** The time a reference's `which` points at in `timeScope` — none when it points at none, or the source left it empty. */
function timeAt(timeScope: unknown, ref: HttpRef, which: 'observedAtPath' | 'unchangedSincePath', readAt: number): { ok: true; time?: number } | Extract<HttpRefReading, { ok: false }> {
  const pointer = ref[which];
  if (pointer === undefined) return { ok: true };
  const time = valueAtPath(timeScope, pointer);
  if (!time.found) return { ok: false, reason: 'address', message: `the time field "${pointer}" (${which}) is not in ${ref.item ? 'the item' : 'the response'}${ref.item && which === 'observedAtPath' ? ' — the "time" of a list read is a field of each item; when only the whole answer holds its time, write "answerTime": "<pointer>"' : ''}` };
  if (time.value === null || time.value === '') return { ok: true };
  const said = parseSourceTime(time.value, ref.timeZone);
  if (said === null) {
    return { ok: false, reason: 'format', message: `the time field "${pointer}" holds ${JSON.stringify(time.value)}, which is not a time` };
  }
  if (said > readAt + CLOCK_TOLERANCE_MS) {
    return {
      ok: false,
      reason: 'format',
      message: `the time field "${pointer}" says ${new Date(said).toISOString()}, later than the read — check the reference's timeZone`,
    };
  }
  return { ok: true, time: Math.min(said, readAt) };
}

/** `yyyy-MM-dd HH:mm:ss.SSS±hh:mm` and its parts left out: date only, no seconds, `T` or a space between,
 *  `.` or `/` between the date's fields, `Z` or no offset. */
const DELIMITED = /^(\d{4})[-./](\d{2})[-./](\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;
/** `yyyyMMdd`, `yyyyMMddHHmm`, `yyyyMMddHHmmss`, and the same with a space or `T` before the time. */
const COMPACT = /^(\d{4})(\d{2})(\d{2})(?:[T ]?(\d{2})(\d{2})(\d{2})?)?$/;

/**
 * The instant (epoch ms) a source's time names, or `null` when it names none. A number is seconds since the
 * epoch, or milliseconds once it is too large to be seconds (from 1e11 — the year 5138 in seconds, 1973 in
 * milliseconds); a string of 10 or 13 digits is the same — except a number whose digits are a compact date
 * of this era (`20261009`, `202610091900`), which some sources write as a number. Other strings are a date and time — delimited
 * (ISO 8601 and the variations sources write) or compact (`202610091900`). A time without an offset is a
 * wall-clock time in `timeZone`, or in UTC when none is given.
 */
/** Whether text is a run of 10 or 13 digits — epoch seconds or milliseconds to `parseSourceTime`, though
 *  as often an id; the binding form does not offer such text as a time. */
export function isEpochText(text: string): boolean {
  return /^\d{10}$|^\d{13}$/.test(text.trim());
}

export function parseSourceTime(raw: unknown, timeZone?: string): number | null {
  if (typeof raw === 'number') {
    if (Number.isInteger(raw) && /^(19|20|21)\d{6}(\d{4}(\d{2})?)?$/.test(String(raw))) {
      const compact = parseSourceTime(String(raw), timeZone);
      if (compact !== null) return compact;
    }
    return Number.isFinite(raw) && raw > 0 ? (raw >= 1e11 ? raw : raw * 1000) : null;
  }
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (isEpochText(text)) return parseSourceTime(Number(text));
  const delimited = DELIMITED.exec(text);
  const parts = delimited ?? COMPACT.exec(text);
  if (!parts) return null;
  const [, y, mo, d, h = '0', mi = '0', s = '0'] = parts;
  const ms = delimited?.[7] ?? '0';
  const [year, month, day, hour, minute, second] = [y, mo, d, h, mi, s].map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute, second, Number(ms.padEnd(3, '0')));
  const back = new Date(wall);
  // Date.UTC rolls an out-of-range field over (month 13, the 31st of a 30-day month) — that is not a time.
  if (
    back.getUTCMonth() !== month - 1 ||
    back.getUTCDate() !== day ||
    back.getUTCHours() !== hour ||
    back.getUTCMinutes() !== minute ||
    back.getUTCSeconds() !== second
  ) {
    return null;
  }
  const offset = delimited?.[8];
  if (offset) {
    if (/^z$/i.test(offset)) return wall;
    const [, sign, oh, om = '0'] = /^([+-])(\d{2}):?(\d{2})?$/.exec(offset)!;
    return wall - (sign === '-' ? -1 : 1) * (Number(oh) * 60 + Number(om)) * 60_000;
  }
  return timeZone ? wallClockToInstant(wall, timeZone) : wall;
}

const zoneFormats = new Map<string, Intl.DateTimeFormat>();

function zoneFormat(timeZone: string): Intl.DateTimeFormat {
  let format = zoneFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    zoneFormats.set(timeZone, format);
  }
  return format;
}

/** Whether `timeZone` is a time zone this runtime knows (an IANA name such as `Asia/Seoul`, or `UTC`). */
export function isTimeZone(timeZone: string): boolean {
  try {
    zoneFormat(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** How far `timeZone`'s wall clock is ahead of UTC at `instant` (ms). */
function zoneOffset(instant: number, timeZone: string): number {
  const field: Record<string, number> = {};
  for (const part of zoneFormat(timeZone).formatToParts(new Date(instant))) field[part.type] = Number(part.value);
  const wall = Date.UTC(field.year, field.month - 1, field.day, field.hour, field.minute, field.second);
  return wall - (instant - (((instant % 1000) + 1000) % 1000));
}

/** The instant at which `timeZone`'s wall clock reads `wall` (the wall-clock fields written as if in UTC).
 *  The offset is taken at the guess and once more at the corrected instant, which settles it on either
 *  side of a daylight-saving change. */
function wallClockToInstant(wall: number, timeZone: string): number {
  const first = wall - zoneOffset(wall, timeZone);
  return wall - zoneOffset(first, timeZone);
}
