import { has } from '../portable.js';
import type { Field, ValueMapping } from './types.js';

/** The chart kinds that write their values on an axis, in one format and one unit. */
export const VALUE_AXIS_KINDS: ReadonlySet<string> = new Set(['chart.bar', 'chart.line', 'chart.area']);

/** The chart kinds whose marks each stand for one value of the field in `y`, and so take the colour of its state. */
export const STATE_MARK_KINDS: ReadonlySet<string> = new Set([...VALUE_AXIS_KINDS, 'chart.scatter']);

/** The chart kinds with a category for each item on their axis, which a click chooses as it chooses a row of a table. */
export const CATEGORY_KINDS: ReadonlySet<string> = new Set([...VALUE_AXIS_KINDS, 'chart.waterfall']);

/** Whether a click on a part of this kind may be on one of the items it shows: a row of a table or a list, a category of a chart — which
 *  a chart over a number axis has none of. */
export const showsItems = (part: Readonly<Record<string, unknown>>): boolean =>
  part.as === 'table' || part.as === 'list' || (CATEGORY_KINDS.has(String(part.as)) && part.xAxisType !== 'value');

/** Whether a category of the chart is several items: one of each group its `color` splits them into. */
export const groupsItems = (part: Readonly<Record<string, unknown>>): boolean => VALUE_AXIS_KINDS.has(String(part.as)) && part.color !== undefined;

/** Whether the colours of a chart tell its series apart: several fields in `y` (a scatter reads one), or a field that groups the rows. */
export const tellsSeriesApart = (kind: string, part: Readonly<Record<string, unknown>>): boolean =>
  part.color !== undefined || (kind !== 'chart.scatter' && Array.isArray(part.y) && part.y.length > 1);

/** The field whose state colours each mark of a chart — none where colour tells the series apart, or the part gives colours of its own. */
export function stateMarkField(kind: string, part: Readonly<Record<string, unknown>>): string | undefined {
  const waterfall = kind === 'chart.waterfall' && part.tone === undefined;
  if (!waterfall && !STATE_MARK_KINDS.has(kind)) return undefined;
  const [first] = Array.isArray(part.series) ? (part.series as unknown[]) : [];
  if (part.colors !== undefined || (first as { color?: unknown } | undefined)?.color !== undefined || tellsSeriesApart(kind, part)) return undefined;
  const y = [part.y].flat()[0];
  return typeof y === 'string' ? y : undefined;
}

/** The mapping keys whose field a chart writes as a word — a category, a slice, a row, a group of its legend — and not as a number. */
export function wordKeys(kind: string, options: Readonly<Record<string, unknown>>): readonly string[] {
  if (kind === 'chart.scatter') return ['color'];
  if (kind === 'chart.gantt') return ['y', 'label', 'color'];
  if (kind === 'chart.heatmap') return ['x', 'y'];
  if (kind === 'chart.radar') return ['axis'];
  return options.xAxisType === 'value' ? ['color'] : ['x', 'name', 'label', 'color'];
}

/** The word `names` gives a raw value — the value itself when it gives none. */
export function wordOf(names: ValueMapping, raw: unknown): unknown {
  if (!Array.isArray(names)) return has(names, String(raw)) ? names[String(raw)] : names['*'] ?? raw;
  const value = Number(raw);
  if (raw === '' || !Number.isFinite(value)) return raw;
  let word = names[0];
  for (let i = 1; i + 1 < names.length; i += 2) if (value >= Number(names[i])) word = names[i + 1];
  return word;
}

type ValueField = Pick<Field, 'label' | 'unit' | 'digits' | 'format'>;

/** How a field's values are written: its `format`, else its `digits` as one. */
export const formatOf = (f: Pick<Field, 'digits' | 'format'>) => f.format ?? (f.digits !== undefined ? `number:${f.digits}` : undefined);

/** The option that formats the value axis — a horizontal chart's runs along x. */
const valueFormatKey = (options: Readonly<Record<string, unknown>>) => (options.horizontal ? 'xFormat' : 'yFormat');

/** What the part leaves to its fields: the format and the unit it does not write itself. */
function leftToFields(options: Readonly<Record<string, unknown>>): { format: boolean; unit: boolean } {
  return { format: options[valueFormatKey(options)] === undefined, unit: options.unit === undefined };
}

const agreed = <T>(values: readonly T[]): T | undefined => (values.every(v => v === values[0]) ? values[0] : undefined);

/**
 * The options a chart takes from the fields its `y` names, where the part does not say them itself: each series its
 * field's `label` — unless a field splits the rows (`color`), which names the series itself; the value axis, the value labels and the tooltip the fields' format and unit. The axis is written one
 * way, so fields that do not agree leave it plain.
 */
export function valueAxisOptions(fields: readonly ValueField[], options: Readonly<Record<string, unknown>>, split = false): Record<string, unknown> {
  const taken: Record<string, unknown> = {};
  if (!split && fields.some(f => f.label !== undefined)) {
    const own = Array.isArray(options.series) ? (options.series as Record<string, unknown>[]) : [];
    const labelled = fields.map((f, i) => ({ ...(f.label !== undefined ? { label: f.label } : {}), ...own[i] }));
    taken.series = [...labelled, ...own.slice(fields.length)];
  }
  const left = leftToFields(options);
  const format = agreed(fields.map(formatOf));
  if (left.format && format !== undefined) taken[valueFormatKey(options)] = format;
  const unit = agreed(fields.map(f => f.unit));
  // A percent writes its own sign.
  const written = left.format ? format : options[valueFormatKey(options)];
  const signed = typeof written === 'string' && /^percent\b/.test(written) && unit?.trim() === '%';
  if (left.unit && unit !== undefined && unit !== '' && !signed) taken.unit = unit;
  return taken;
}

/** Which of `format` and `unit` a chart's fields do not agree on and the part does not settle — what its axis then writes plain. */
export function unsettledValues(fields: readonly ValueField[], options: Readonly<Record<string, unknown>>): ('format' | 'unit')[] {
  const left = leftToFields(options);
  const differ = (values: readonly unknown[]) => new Set(values).size > 1;
  return [
    ...(left.format && differ(fields.map(formatOf)) ? (['format'] as const) : []),
    ...(left.unit && differ(fields.map(f => f.unit)) ? (['unit'] as const) : []),
  ];
}
