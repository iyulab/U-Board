// The kinds a part's `as` takes — generated from the widget library's own catalog and the board's own kinds, so the
// validator, the schema and the rulebook a model reads list the same kinds, and a kind the library adds is not missing
// from any of them. The catalog is the copy written at build time (`widget-catalog.generated.ts`), not the library
// itself, so this module reaches no package at runtime.

import { STATE_MARK_KINDS } from './chart-values.js';
import { WIDGET_CATALOG } from './widget-catalog.generated.js';
import type { WidgetCatalogEntry } from './widget-catalog.js';

/** A kind of part: its name, what draws it, what it shows, and whether it reads data. */
export interface PartKind {
  /** The name a part's `as` takes. */
  kind: string;
  /** The widget of the widget library that draws it; absent for a kind the board draws itself. */
  widget?: string;
  /** What it shows, in one line. */
  shows: string;
  /** Whether a part of this kind reads data (`of`, or `each`): `needs` · `may` · `no`. */
  of: 'needs' | 'may' | 'no';
  /** The options the widget takes, by name — empty for a kind the board draws itself. */
  options: string[];
  /** For an option of the widget that lets only some words through (a gauge's `form`), those words. */
  choices?: Record<string, string[]>;
  /** For an option of the widget that is a list of settings (a chart's `referenceLines`), the fields each item takes — see `WidgetCatalogEntry.lists`. */
  lists?: WidgetCatalogEntry['lists'];
  /** The options the board reads itself, before it hands the rest to the widget: which field a list's line shows, a
   *  chart's mapping, a marker's shape. */
  own: string[];
  /** The widget's options an option the board reads itself takes the place of — by the board's word, the widget's
   *  (a list's `max` is the widget's `maxItems`). The widget's word is not an option of the kind: one setting has one
   *  name. */
  stands?: Record<string, string>;
}

/** The mapping a chart of this widget takes — which field is x, y, … — exactly what the library names for it, read from the
 *  catalog: a key the chart does not read is not one a part of it takes (it was accepted and changed nothing — a pie's `name`,
 *  a bar's `group`), and a key the library gives a chart is one a part takes once the catalog is written again. A gantt's
 *  `texture` is the field of the words (`hatch`, `dashed`) that say how an interval is drawn. The library's treemap names none:
 *  the part's `name` and `value` are read here, where the rows gain them (see the picture). A bar's or a point's `tone` is not the part's to name: it is the state of the field it shows. */
export function chartMapping(widget: string): readonly string[] {
  const named = (WIDGET_CATALOG.find(c => c.widget === widget)?.mappingKeys ?? []).filter(key => !(key === 'tone' && STATE_MARK_KINDS.has(widget)));
  return widget === 'chart.treemap' ? [...named, 'name', 'value'] : named;
}

/**
 * The general built-ins, each drawn by a widget of the library — under the board's name where the two differ: a
 * board's `stat` is the library's `metric`, its `stat-list` the library's `kv`.
 */
const GENERAL: readonly (readonly [kind: string, widget: string, of: PartKind['of'], own?: readonly string[], stands?: Readonly<Record<string, string>>])[] = [
  ['status-card', 'status-card', 'needs', ['subtitle', 'meter', 'note', 'state', 'numerals']],
  ['header', 'header', 'may', ['kicker', 'subtitle', 'clock', 'time', 'date', 'since', 'scale', 'kickerInk']],
  ['stat', 'metric', 'needs', ['subtitle', 'trend', 'change', 'polarity', 'numerals']],
  ['stat-list', 'kv', 'needs', ['subtitle', 'state', 'numerals']],
  ['list', 'list', 'needs', ['subtitle', 'primary', 'secondary', 'trailing', 'badge', 'time', 'state', 'max', 'variant', 'numerals'], { max: 'maxItems', variant: 'layout' }],
  ['table', 'table', 'needs', ['subtitle', 'state']],
  ['bar-list', 'bar-list', 'needs', ['subtitle', 'label', 'value', 'state']],
  ['status-grid', 'status-grid', 'needs', ['subtitle', 'label', 'value', 'state']],
  // the widget's `subtitle` is the words in its dial: a part's `title`
  ['gauge', 'gauge', 'needs', ['subtitle'], { title: 'subtitle' }],
];

/** The kinds only a spatial board has, and the two that structure a board: a group of parts, and an own drawing. */
const BOARD_KINDS: readonly PartKind[] = [
  { kind: 'marker', shows: 'a point on a canvas, in its status, with a label', of: 'may', options: [], own: ['shape', 'symbol', 'note', 'labelAt'] },
  { kind: 'label', shows: 'a text on a canvas, from a field or fixed', of: 'may', options: [], own: ['scale', 'ink', 'face'] },
  { kind: 'legend', shows: "the board's statuses that are in use", of: 'no', options: [], own: [] },
  { kind: 'group', shows: 'several parts drawn together on a small canvas of their own', of: 'may', options: [], own: ['size', 'parts', 'place', 'shapes', 'links'] },
  { kind: 'element', shows: "a drawing of the board's own, from its elements", of: 'may', options: [], own: ['element', 'props', 'bind', 'state'] },
];

/** Widget options a board does not offer: a chart tells its host which category a reader chose, and nothing of a board listens —
 *  written on a part they would change what a press looks like and nothing else. */
const UNHEARD: ReadonlySet<string> = new Set(['selectable', 'selected']);

/** The widget's words for a list with no items: a part's own `empty`, which every part that reads a list has. */
const EMPTY = 'empty';

/** Whether a part of this kind can show words where its list has no items (`empty`) — its widget takes them. */
export const saysEmpty = (kind: PartKind): boolean =>
  WIDGET_CATALOG.some(c => c.widget === kind.widget && c.options.includes(EMPTY));

/** What a board's kind shows where the widget's own line says it otherwise: a board's stat list reads the fields `show` names of
 *  what it reads — it is not handed the widget's array of rows. */
const BOARD_SHOWS: Readonly<Record<string, string>> = {
  'stat-list': 'Label · value pairs — one for each field `show` names, in its state’s colour',
};

function generate(): PartKind[] {
  const catalog = WIDGET_CATALOG;
  const entry = (widget: string) => {
    const found = catalog.find(c => c.widget === widget);
    if (!found) throw new Error(`the widget library has no "${widget}" widget`);
    return found;
  };
  const fromWidget = (kind: string, widget: string, of: PartKind['of'], own: readonly string[] = [], stands?: Readonly<Record<string, string>>): PartKind => {
    const replaced = new Set(Object.values(stands ?? {}));
    const choices = Object.entries(entry(widget).choices ?? {}).filter(([option]) => !replaced.has(option));
    return {
      kind,
      widget,
      shows: BOARD_SHOWS[kind] ?? entry(widget).description,
      of,
      options: entry(widget).options.filter(option => !replaced.has(option) && option !== EMPTY && !UNHEARD.has(option)),
      ...(choices.length > 0 ? { choices: Object.fromEntries(choices.map(([option, words]) => [option, [...words]])) } : {}),
      ...(entry(widget).lists !== undefined
        ? { lists: Object.fromEntries(Object.entries(entry(widget).lists!).map(([option, fields]) => [option, Object.fromEntries(Object.entries(fields).map(([field, { type, enum: words }]) => [field, { type, ...(words !== undefined ? { enum: [...words] } : {}) }]))])) }
        : {}),
      own: [...own],
      ...(stands !== undefined ? { stands: { ...stands } } : {}),
    };
  };
  return [
    ...GENERAL.map(([kind, widget, of, own, stands]) => fromWidget(kind, widget, of, own, stands)),
    ...catalog.filter(c => c.category === 'chart').map(c => fromWidget(c.widget, c.widget, 'needs', [...chartMapping(c.widget), 'subtitle'])),
    ...BOARD_KINDS,
  ];
}

/** Every kind a part may be, in the order a rulebook lists them: general built-ins, charts, then the board's own. */
export const PART_KINDS: readonly PartKind[] = generate();

const BY_KIND = new Map(PART_KINDS.map(k => [k.kind, k]));

/**
 * The board's word for a widget the library names otherwise — what a writer who knows the library reaches for. A
 * `status` widget's rows are a stat list's: label · value pairs, each in its tone.
 */
const BOARD_WORD: Readonly<Record<string, string>> = {
  ...Object.fromEntries(GENERAL.filter(([kind, widget]) => kind !== widget).map(([kind, widget]) => [widget, kind])),
  status: 'stat-list',
};

/** The kind a part's `as` names, or `undefined` when it names none. */
export function partKind(as: string): PartKind | undefined {
  return BY_KIND.get(as);
}

/** The kind a board writes for a name of the widget library's that is not a kind of its own (`metric` → `stat`). */
export function boardWordFor(name: string): string | undefined {
  return BOARD_WORD[name];
}
