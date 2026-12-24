import type { Field } from './types.js';

/** The chart kinds that write their values on an axis, in one format and one unit. */
export const VALUE_AXIS_KINDS: ReadonlySet<string> = new Set(['chart.bar', 'chart.line', 'chart.area']);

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
 * field's `label`; the value axis, the value labels and the tooltip the fields' format and unit. The axis is written one
 * way, so fields that do not agree leave it plain.
 */
export function valueAxisOptions(fields: readonly ValueField[], options: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const taken: Record<string, unknown> = {};
  if (fields.some(f => f.label !== undefined)) {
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
