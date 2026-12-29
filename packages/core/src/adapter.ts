import { has } from './portable.js';
import type { Binding, Derive, ItemField, Widget, ValueMap } from './view-document.js';
import { formatValue, parseTemplate } from './elements/template.js';
import { getByPointer } from './json-patch.js';
import { whereMatches } from './where.js';
import { metaOf, type ValueMeta } from './value-meta.js';

/**
 * A pluggable resolver for one specific external system's values (docs/concepts.md — "Adapter").
 * The core binding surface stays generic: this interface knows nothing about any particular
 * system (a CMMS, or otherwise) — that knowledge lives entirely inside a concrete Adapter.
 */
export interface Adapter {
  /** Matches a Binding's `adapter` field to select which Adapter resolves it. */
  readonly id: string;
  /** Resolves one binding's opaque `ref` to its current value. */
  resolve(ref: unknown): Promise<ResolvedBinding>;
  /** Where this adapter's data comes from, as its source asks to be named — an agency and its open-data
   * portal, a weather service. A viewer names it under every board that binds to this adapter, since a
   * source's license often makes that a condition of use. Omitted, nothing is shown. */
  readonly attribution?: Attribution;
  /** Whether this adapter's values are example data, not a live source's — a board that binds to it says so under it,
   * so no one reads made-up figures as real ones. Omitted: live. */
  readonly sample?: boolean;
}

/** How a data source is named where its data is shown (`Adapter.attribution`). */
export interface Attribution {
  /** The credit as the source words it, e.g. "Seoul Open Data Plaza (KOGL Type 1)". */
  text: string;
  /** Where it links — the source's site or the dataset's page. http(s) only; anything else is shown as text. */
  url?: string;
}

/** How current a resolved binding's value is (docs/concepts.md — "Binding"). `live` — the
 * adapter reached the source system just now. `stale` — the value shown is not current: the adapter
 * could not reach the source and shows the last-known value, or the source's latest value is older
 * than the binding expects (`lagging`). `disconnected` — no value has ever been
 * reached (no matching adapter, or the source has never resolved). SCADA/HMI practice treats
 * these as distinct operator-facing states rather than one binary flag — a renderer decides how
 * to show each. */
export type ConnectionQuality = 'live' | 'stale' | 'disconnected';

/** Why a binding is not `live`, when the adapter can tell — each names a different fix, so an
 * operator reading "disconnected" knows whom to call. `transport` — the source could not be reached
 * (network, timeout, server error). `auth` — the source refused the credentials. `address` — the
 * source answered, but not with what the binding points at (unknown path, empty result, renamed
 * field): the binding, not the network, needs attention. `format` — the source answered in a form the
 * binding cannot read (XML or HTML where JSON was needed): how it is asked, not what it points at, needs
 * attention. `source` — the source answered with success but said in its answer that it could not serve the
 * request (a key it does not accept, a query it rejects, a quota): what it said is the fix, read it.
 * `throttled` — requests are being rate limited. `lagging` — the source answered, but its latest
 * value is older than the binding expects of it: the source has stopped or fallen behind updating, not the
 * network or the binding. `unchanged` — the source answered with a value it calls current, which has been the same for longer
 * than the binding allows (`maxUnchangedSeconds`): what measures it may be stuck. It annotates `quality` and never changes it. `pending` — the source is being read and has
 * not answered yet, with no earlier answer to show meanwhile (a slow source, the first time a board reads it): wait,
 * nothing needs fixing. */
export type QualityReason = 'transport' | 'auth' | 'address' | 'format' | 'source' | 'throttled' | 'lagging' | 'unchanged' | 'pending';

export interface ResolvedBinding {
  value: unknown;
  quality: ConnectionQuality;
  /** Why `quality` is not `live`, if the adapter knows. Ignored on a `live` reading. */
  reason?: QualityReason;
  /** What went wrong, in words for whoever fixes it — for `source`, what the source itself said. Only for
   *  someone who can change the binding or its data source: an adapter serving the public leaves it out.
   *  Ignored on a `live` reading. `describeQuality` writes it after the cause, so a viewer's tooltip says it. */
  message?: string;
  /** When `value` was observed (ISO 8601), if the adapter knows — the time the source says it
   * observed the value when it says so (an HTTP reference's `observedAtPath`), else when the response says it was
   * made, else the time it was read; for `stale`, that of the last successful reading. It tells a last-known value of seconds
   * ago from one of days ago. Ignored on a `disconnected` reading. */
  observedAt?: string;
  /** When `value` last became what it is (ISO 8601), if the adapter knows — as the source says it (an HTTP reference's
   * `unchangedSincePath`), or as the adapter has seen. Not when it was observed: a source observes the same value again and again.
   * A binding with `maxUnchangedSeconds` is judged by it. */
  unchangedSince?: string;
  /** What the adapter knows about this value beyond how current it is — where it came from, whether it was read or worked
   *  out, what it went through — as a flat map of words, numbers and yes/no values under names of the host's own. A viewer
   *  shows it beside the value (a tooltip) and does nothing else with it: it is not a binding, a state rule does not read
   *  it, and a server that serves a board to the public does not pass it on. Ignored on a `disconnected` reading; what is
   *  not a word, a finite number or a yes/no is dropped, and only the first 16 entries are kept (`metaOf`). */
  meta?: ValueMeta;
}

export interface ResolvedWidget {
  /** Carried through unchanged from the source Widget — resolution only touches `props`, and a
   * renderer still needs to know which widget kind to hand these props to. */
  type: string;
  /** The widget's static `props` merged with every binding whose reading has a value to show —
   * `live` or `stale`. A `disconnected` binding leaves its static value (or absence) in place. */
  props: Record<string, unknown>;
  /** Connection quality per bound prop key. A key is present only for props that had a
   * binding — unbound (static-only) props carry no entry, since quality doesn't apply to them. */
  quality: Record<string, ConnectionQuality>;
  /** Why a bound prop is not `live`, per prop path, for the bindings whose adapter reported a
   * cause. Absent when none did — a binding with no matching adapter, or whose adapter rejected,
   * carries no cause: the core cannot tell a misconfiguration from a host that did not wire it. */
  reasons?: Record<string, QualityReason>;
  /** What went wrong, per prop path, in the words the adapter gave (`ResolvedBinding.message`) — a binding the core
   * itself could not read (`at`, `derive`) says why here too. For whoever can fix the binding; absent when none did. */
  messages?: Record<string, string>;
  /** When each bound prop's value was obtained from its source (ISO 8601), per prop path, for the
   * `live` and `stale` bindings whose adapter reported it. Absent when none did. */
  observedAt?: Record<string, string>;
  /** Since when each bound prop marked `unchanged` has been what it is (ISO 8601), per prop path. Absent when none is. */
  unchangedSince?: Record<string, string>;
  /** What each bound prop's reading said about its value (`ResolvedBinding.meta`), per prop path, for the readings whose adapter
   * gave some. Absent when none did. */
  meta?: Record<string, ValueMeta>;
  /** The widget's own tokens (`Widget.tokens`), carried through unchanged. */
  tokens?: Record<string, string>;
  /** Its sources have not answered yet, so `props` holds only what the document itself says: drawn as a place that waits, with its title. */
  waiting?: true;
}

/**
 * Resolves every binding on a widget against the given adapters, producing the props a renderer
 * hands to the widget library plus per-prop connection quality. A binding whose adapter id
 * doesn't match any given Adapter — or whose adapter rejects instead of returning a result (a
 * network timeout, for example) — is reported `disconnected` and its prop is left at whatever
 * static value (or absence) it already had, never overwritten with a missing value. The same holds
 * when the adapter itself reports `disconnected`: its reason is recorded, its value is not merged. One
 * binding's adapter failing never fails the others: connectivity problems are data to show, not
 * exceptions to propagate — a widget that can't reach its source should render disconnected, not
 * take the rest of the document down with it. A `stale` reading only ever comes from the adapter
 * itself — `resolveWidget`
 * has no memory of past calls, so it cannot infer staleness on its own.
 *
 * A binding key may be a dotted path (e.g. `"data.status"`) to reach a field nested inside a
 * widget library's own config shape (u-widgets nests bindable fields under `data`) — resolution
 * writes into that path without disturbing the rest of the object it lives in. A numeric segment
 * indexes into an array that is already there (`"items.1.value"`).
 */
export async function resolveWidget(
  widget: Widget,
  adapters: readonly Adapter[]
): Promise<ResolvedWidget> {
  return (await resolveWidgetReadings(widget, adapters)).widget;
}

/** `resolveWidget`, with each binding’s reading as the source gave it (`ResolvedBindings.readings`) — what a part’s
 *  state is named from. */
export async function resolveWidgetReadings(
  widget: Widget,
  adapters: readonly Adapter[],
  now: number = Date.now()
): Promise<{ widget: ResolvedWidget; readings: Record<string, unknown>; live: ReadonlySet<string> }> {
  const { values: props, quality, reasons, messages, observedAt, unchangedSince, meta, readings, live } = await resolveBindings({ ...widget.props }, widget.bindings, adapters, undefined, now);
  const resolved: ResolvedWidget = { type: widget.type, props: withoutUnknownEmpty(widget, props, readings), quality };
  if (widget.tokens !== undefined) resolved.tokens = widget.tokens;
  if (Object.keys(reasons).length > 0) resolved.reasons = reasons;
  if (Object.keys(messages).length > 0) resolved.messages = messages;
  if (Object.keys(observedAt).length > 0) resolved.observedAt = observedAt;
  if (Object.keys(unchangedSince).length > 0) resolved.unchangedSince = unchangedSince;
  if (Object.keys(meta).length > 0) resolved.meta = meta;
  return { widget: resolved, readings, live };
}

/**
 * A chart or a list says its words for a list with no items (`options.empty`) of the rows it is given — and a widget whose list could not
 * be read still holds the static rows it was written with, often none. The words are left out then: not known is not empty.
 */
function withoutUnknownEmpty(widget: Widget, props: Record<string, unknown>, readings: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const options = props['options'];
  if (widget.bindings?.['data'] === undefined || Object.hasOwn(readings, 'data') || typeof options !== 'object' || options === null || !('empty' in options)) return props;
  const { empty: _empty, ...rest } = options;
  return { ...props, options: rest };
}

/** What `resolveBindings` gives back: `values` with every readable binding written in, and per path how it read. */
export interface ResolvedBindings {
  values: Record<string, unknown>;
  quality: Record<string, ConnectionQuality>;
  reasons: Record<string, QualityReason>;
  messages: Record<string, string>;
  observedAt: Record<string, string>;
  unchangedSince: Record<string, string>;
  meta: Record<string, ValueMeta>;
  /** Per path, the value read from the source — before the binding’s `map` and before `accept` — for the readings
   *  that had one (`live` or `stale`). What a state is named from (`StateRule.from`). */
  readings: Record<string, unknown>;
  /** The reading-only bindings (a key that starts with `$`) that were `live`. Their quality is in none of the records above:
   *  it says nothing about the values the widget shows. */
  live: ReadonlySet<string>;
}

/**
 * The one binding resolution, for whatever carries bindings — a widget's props, a connector's label and style: each
 * binding read through its adapter and, when the reading has a value (`live` or `stale`), written at its dotted path
 * into `values` (after `map`); `accept` may refuse a value for a path, which then keeps its static value. Failures are
 * qualities, never exceptions — see `resolveWidget`.
 */
export async function resolveBindings(
  values: Record<string, unknown>,
  bindings: Record<string, Binding> | undefined,
  adapters: readonly Adapter[],
  accept: (path: string, value: unknown) => unknown = (_path, value) => value,
  now: number = Date.now()
): Promise<ResolvedBindings> {
  const quality: Record<string, ConnectionQuality> = {};
  const reasons: Record<string, QualityReason> = {};
  const messages: Record<string, string> = {};
  const observedAt: Record<string, string> = {};
  const unchangedSince: Record<string, string> = {};
  const meta: Record<string, ValueMeta> = {};
  const readings: Record<string, unknown> = {};
  const props = values;

  const bindingEntries = Object.entries(bindings ?? {});
  await Promise.all(
    bindingEntries.map(async ([propPath, binding]) => {
      const adapter = adapters.find(a => a.id === binding.adapter);
      if (!adapter) {
        quality[propPath] = 'disconnected';
        return;
      }
      try {
        const resolved = await adapter.resolve(binding.ref);
        // Only a reading that has a value to show replaces the static one: `live` is current,
        // `stale` is the last-known value by definition. A `disconnected` reading has none — any
        // `value` it carries is meaningless — so the author's placeholder stays.
        // `at` reads inside the value; nothing there means the binding points at what the source does not have.
        let read = resolved.value;
        if (binding.at !== undefined && resolved.quality !== 'disconnected') {
          try {
            read = getByPointer(resolved.value, binding.at);
          } catch {
            quality[propPath] = 'disconnected';
            reasons[propPath] = 'address';
            messages[propPath] = `at "${binding.at}" is not in the reading`;
            return;
          }
        }
        if (resolved.quality !== 'disconnected') {
          if (binding.derive !== undefined) {
            const derived = deriveValue(binding.derive, read);
            if (derived === undefined) {
              quality[propPath] = 'disconnected';
              reasons[propPath] = 'address';
              messages[propPath] = 'the reading cannot be derived from — a value it needs is not there';
              return;
            }
            read = derived;
          }
          // A part that shows a text or a number cannot show an object or a list: it would be drawn as "[object Object]", live.
          if (binding.scalar === true && typeof read === 'object' && read !== null) {
            quality[propPath] = 'disconnected';
            reasons[propPath] = 'format';
            messages[propPath] = `the reading is ${Array.isArray(read) ? 'a list' : 'an object'} where the part shows a text or a number — say where in the answer the value is (a valuePath on the read, or the field's own pointer)`;
            return;
          }
          // A widget that draws rows cannot draw anything else: it would show its own error, live.
          if (binding.list === true && read !== null && read !== undefined && !Array.isArray(read)) {
            quality[propPath] = 'disconnected';
            reasons[propPath] = 'format';
            messages[propPath] = typeof read === 'object'
              ? `the reading is an object${Object.keys(read).length > 0 ? ` with the names ${Object.keys(read).slice(0, 3).map(k => JSON.stringify(k)).join(', ')}${Object.keys(read).length > 3 ? ', …' : ''}` : ''} where the part draws a list — point the read's "list" at an array, or read the object's members as one: "members": true, with "key" the field their names go in`
              : `the reading is a ${typeof read} where the part draws a list — point the read's "list" at an array`;
            return;
          }
          readings[propPath] = read;
          const mapped = binding.map ? applyValueMap(binding.map, read, now) : read;
          const gained = binding.itemFields ? withItemFields(binding.itemFields, mapped, now) : mapped;
          const value = accept(propPath, typeof binding.text === 'string' ? writeText(binding.text, gained) : gained);
          // A key that starts with `$` is a reading only: what a part draws around itself, not a prop of its widget.
          if (value !== undefined && !propPath.startsWith('$')) setPath(props, propPath, value);
        }
        // Late says more than unchanged: a source that has fallen behind has nothing newer to have changed.
        const stuck = resolved.quality === 'live' && isUnchanged(binding, resolved, now);
        quality[propPath] = stuck ? 'stale' : resolved.quality;
        if (stuck) {
          reasons[propPath] = 'unchanged';
          unchangedSince[propPath] = resolved.unchangedSince!;
        } else if (resolved.reason && resolved.quality !== 'live') reasons[propPath] = resolved.reason;
        if (resolved.message && resolved.quality !== 'live') messages[propPath] = resolved.message;
        if (resolved.observedAt && resolved.quality !== 'disconnected') observedAt[propPath] = resolved.observedAt;
        const noted = resolved.quality !== 'disconnected' ? metaOf(resolved.meta) : undefined;
        if (noted) meta[propPath] = noted;
      } catch {
        quality[propPath] = 'disconnected';
      }
    })
  );
  // A reading-only key says nothing about how current the widget's own values are.
  const live = new Set<string>();
  for (const [propPath] of bindingEntries) {
    if (!propPath.startsWith('$')) continue;
    if (quality[propPath] === 'live') live.add(propPath);
    delete quality[propPath];
    delete reasons[propPath];
    delete messages[propPath];
    delete observedAt[propPath];
    delete unchangedSince[propPath];
    delete meta[propPath];
  }
  return { values: props, quality, reasons, messages, observedAt, unchangedSince, meta, readings, live };
}

/**
 * The seconds from `now` (epoch milliseconds) to a time: ISO text, or a number of epoch seconds (below 1e11) or milliseconds.
 * Negative once the time has passed; `undefined` for anything that is not a time.
 */
export function secondsFromNow(value: unknown, now: number): number | undefined {
  let at: number | undefined;
  if (typeof value === 'number' && Number.isFinite(value)) at = Math.abs(value) < 1e11 ? value * 1000 : value;
  else if (typeof value === 'string' && value.trim() !== '' && Number.isNaN(Number(value))) at = Date.parse(value);
  else if (typeof value === 'string' && value.trim() !== '') at = Math.abs(Number(value)) < 1e11 ? Number(value) * 1000 : Number(value);
  return at === undefined || Number.isNaN(at) ? undefined : (at - now) / 1000;
}

/** The value `map` gives `value` (`Binding.map`): the entry for the value's text when it is a
 * string, number, boolean or `null`; else the first range a numeric value falls in; else
 * `otherwise`; else the value unchanged. */
export function applyValueMap(map: ValueMap, value: unknown, now: number = Date.now()): unknown {
  // A document is not always validated before it is resolved; a map that is not one changes nothing.
  if (!isObject(map)) return value;
  if (map.relativeTo === 'now') {
    const seconds = secondsFromNow(value, now);
    const range = seconds !== undefined && Array.isArray(map.ranges) ? map.ranges.find(r => inRange(r, seconds)) : undefined;
    return range ? range.value : 'otherwise' in map ? map.otherwise : value;
  }
  const key = value === null || ['string', 'number', 'boolean'].includes(typeof value) ? String(value) : undefined;
  if (key !== undefined && isObject(map.values) && has(map.values, key)) return map.values[key];
  const n = numericValue(value);
  if (n !== undefined && Array.isArray(map.ranges)) {
    const range = map.ranges.find(r => inRange(r, n));
    if (range) return range.value;
  }
  return 'otherwise' in map ? map.otherwise : value;
}

/**
 * The number a list reduces to (`Binding.derive`): how many items there are, or the sum, smallest, largest or mean of a field of
 * them — over the items whose fields equal `where`. An item's field that is not a number is left out; the sum and the count
 * of nothing are 0, the smallest, largest and mean of nothing are `undefined`. A value that is not a list reduces to nothing.
 */
export function deriveValue(derive: Derive, value: unknown): number | undefined {
  if (!Array.isArray(value) || !isObject(derive)) return undefined;
  const read = (item: unknown, from: string): unknown => {
    if (!isObject(item)) return undefined;
    if (!from.startsWith('/')) return (item as Record<string, unknown>)[from];
    try {
      return getByPointer(item, from);
    } catch {
      return undefined;
    }
  };
  const where = isObject(derive.where) ? Object.entries(derive.where) : [];
  // A list a source cuts or pads may hold `null` where an item would be: nothing is there, so nothing is counted or read.
  const kept = value.filter(item => item !== null && item !== undefined && where.every(([from, expected]) => whereMatches(read(item, from), expected)));
  if (derive.op === 'count') return kept.length;
  if (typeof derive.field !== 'string') return undefined;
  const numbers = kept.map(item => numericValue(read(item, derive.field!))).filter((n): n is number => n !== undefined);
  if (derive.op === 'sum') return numbers.reduce((a, b) => a + b, 0);
  if (numbers.length === 0) return undefined;
  if (derive.op === 'min') return Math.min(...numbers);
  if (derive.op === 'max') return Math.max(...numbers);
  if (derive.op === 'avg') return numbers.reduce((a, b) => a + b, 0) / numbers.length;
  return undefined;
}

/** Between the names of a list of codes read as one text (`["erp", "wms"]` → `ERP · WMS`). */
const CODE_JOINER = ' · ';

/** An item field's value through its `map`. A list of codes — a source that answers `["erp", "wms"]` for a row — is named
 *  element by element, each as a lone value is, and read as one text; a list holding anything but plain values has no
 *  name of its own and goes through the map whole, as it always did. */
function mapField(map: ValueMap, value: unknown, now: number): unknown {
  const isCode = (v: unknown) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
  if (!Array.isArray(value) || !value.every(isCode)) return applyValueMap(map, value, now);
  return value.map(v => applyValueMap(map, v, now)).join(CODE_JOINER);
}

/** Whether a reading has been the same for longer than its binding allows. One whose last change the adapter does not say is not judged. */
function isUnchanged(binding: Binding, resolved: ResolvedBinding, now: number): boolean {
  if (typeof binding.maxUnchangedSeconds !== 'number' || typeof resolved.unchangedSince !== 'string') return false;
  const since = Date.parse(resolved.unchangedSince);
  return Number.isFinite(since) && now - since > binding.maxUnchangedSeconds * 1000;
}

/** A list `value` whose items have gained `fields` (`Binding.itemFields`): each the value of the item's `from` field — a
 *  key, or a JSON Pointer when it starts with `/` — mapped when the field has a map (a list of codes: each code, read as one
 *  text — `mapField`). A field the item does not have
 *  gains nothing to show. A value that is not a list, and an item that is not an object, are left as they are. A field
 *  mapped against the clock (`relativeTo: 'now'`) reads `now` (epoch milliseconds) — the moment the document was read, the same
 *  one the binding's own map reads, however long the source took to answer. */
export function withItemFields(fields: Record<string, ItemField>, value: unknown, now: number = Date.now()): unknown {
  if (!isObject(fields)) return value;
  const entries = Object.entries(fields).filter(([, f]) => isObject(f) && typeof f.from === 'string');
  const read = (item: Record<string, any>, from: string): unknown => {
    if (!from.startsWith('/')) return item[from];
    try {
      return getByPointer(item, from);
    } catch {
      return undefined;
    }
  };
  const fieldsOf = entries.filter(([, f]) => typeof f.text !== 'string');
  const texts = entries.filter(([, f]) => typeof f.text === 'string');
  const gain = (item: unknown) => {
    if (!isObject(item) || Array.isArray(item)) return item;
    const gained = { ...item, ...Object.fromEntries(fieldsOf.map(([name, f]) => [name, f.map ? mapField(f.map, read(item, f.from), now) : read(item, f.from)])) };
    return texts.length === 0 ? gained : { ...gained, ...Object.fromEntries(texts.map(([name, f]) => [name, writeText(f.text!, gained)])) };
  };
  return Array.isArray(value) ? value.map(gain) : gain(value);
}

/** `value` written into `text` (`Binding.text`): each `{{field}}` the value's field — `{{.}}` the value — in a template
 *  element's value grammar; a field it does not have is empty. A text that is not one (a section, an unclosed hole)
 *  is returned as it is. */
export function writeText(text: string, value: unknown): string {
  const parsed = parseTemplate(text);
  if (!parsed.ok) return text;
  return parsed.nodes.map(node => {
    if (node.kind === 'text') return node.text;
    if (node.kind !== 'value') return '';
    const found = node.path === '.' ? value : node.path.split('.').reduce<unknown>((at, step) => (isObject(at) ? at[step] : undefined), value);
    const shown = formatValue(found, node);
    return shown === undefined || shown === null ? '' : String(shown);
  }).join('');
}

/** Whether `n` falls in `range` — `min` included, `max` not. A range with no numeric bound holds nothing. */
function inRange(range: unknown, n: number): boolean {
  if (!isObject(range)) return false;
  const min = typeof range.min === 'number' ? range.min : undefined;
  const max = typeof range.max === 'number' ? range.max : undefined;
  if (min === undefined && max === undefined) return false;
  return (min === undefined || n >= min) && (max === undefined || n < max);
}

const isObject = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null;

/** Text that is a number written in decimal — `92.5`, `-3`, `.5`, `1e3` — with spaces around it
 *  allowed. Not `0x10` or `0b11`, which `Number` would also read. */
const DECIMAL = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i;

/** The number a source value stands for: a finite number, or decimal text (`" 92.5 "`) — sources
 * often send decimals as text. Booleans, `null`, empty text and other notations are not numbers here. */
function numericValue(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || !DECIMAL.test(value)) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

/** Sets `path` (dot-separated) on `target`, copying each object or array along the way so the
 * caller's original nested values are never mutated in place. A segment that lands on an existing
 * array indexes into a copy of it, so `items.1.v` updates one element and keeps the array an array. */
function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.');
  let cursor: Record<string, unknown> = target;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    const existing = cursor[key];
    const next = Array.isArray(existing)
      ? [...existing]
      : typeof existing === 'object' && existing !== null
        ? { ...(existing as Record<string, unknown>) }
        : {};
    cursor[key] = next;
    cursor = next as Record<string, unknown>;
  }
  cursor[keys[keys.length - 1]] = value;
}
