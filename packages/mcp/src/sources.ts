import { dataReadOf, drawBoard, expandVariables, getByPointer, type Adapter, type Board, type QualityReason } from '@iyulab/u-board/domain';
import { isHttpRef, placedAt, readHttpRef, type HttpRef } from '@iyulab/u-board/picture';
import type { BoardFinding } from '@iyulab/u-board/check';
import { UBoardApiError, type ResolveRef, type Resolved, type SourceSummary } from './client.js';

/** A data source a host reads for its own boards, as it tells the board tools of it: the adapter its viewer reads through, and what to call it. */
export interface BoardSource {
  /** What the viewer is given for this source: its `id` is a data read's `from`, and `resolve({ path })` answers a request whole. */
  adapter: Adapter;
  /** What people call it; the adapter's id when left out. */
  name?: string;
  /** The paths it answers and what each holds, in words. */
  description?: string;
  /** The paths it answers, when there is a list of them. */
  paths?: readonly string[];
}

/** The sources of a store that keeps one board: what `list_sources` and `sample_source` ask, and what a board's names are held against. */
export interface StoreSources {
  listSources(): Promise<SourceSummary[]>;
  resolve(sourceId: string, ref: ResolveRef): Promise<Resolved>;
}

export function storeSources(sources: readonly BoardSource[]): StoreSources {
  const byId = new Map(sources.map(source => [source.adapter.id, source.adapter]));
  return {
    listSources: async () =>
      sources.map(({ adapter, name, description, paths }) => ({
        id: adapter.id,
        name: name ?? adapter.id,
        ...(description !== undefined && { description }),
        ...(paths && { paths: [...paths] }),
        ...(adapter.attribution && { attribution: adapter.attribution }),
        ...(adapter.sample !== undefined && { sample: adapter.sample }),
      })),
    resolve: async (id, ref) => {
      const adapter = byId.get(id);
      if (!adapter) throw new UBoardApiError(404, { code: 'NOT_FOUND', message: `no data source "${id}" — there are: ${[...byId.keys()].join(', ')}` });
      try {
        return await adapter.resolve(ref);
      } catch (error) {
        return { quality: 'disconnected', reason: 'transport', message: error instanceof Error ? error.message : String(error) };
      }
    },
  };
}

type Row = Record<string, unknown>;
const isObject = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);
const pointerKey = (key: string) => key.replace(/~/g, '~0').replace(/\//g, '~1');
/** Names said in a message: enough to choose from, never a list of thousands. */
const some = (names: Iterable<unknown>, max = 12): string => {
  const all = [...new Set([...names].map(String))];
  return `${all.slice(0, max).join(', ')}${all.length > max ? `, … ${all.length - max} more` : ''}`;
};
const has = (row: unknown, pointer: string): boolean => {
  try {
    return getByPointer(row, pointer) !== undefined;
  } catch {
    return false;
  }
};
const fieldsIn = (rows: readonly unknown[]) => some(rows.slice(0, 200).flatMap(row => (isObject(row) ? Object.keys(row) : [])));

/** Everything in `value` that is a binding: where a source is read, wherever the picture holds it. */
function bindingsIn(value: unknown): { adapter: string; ref: HttpRef; list?: boolean }[] {
  if (Array.isArray(value)) return value.flatMap(bindingsIn);
  if (!isObject(value)) return [];
  if (typeof value['adapter'] === 'string' && isHttpRef(value['ref'])) return [value as never];
  return Object.values(value).flatMap(bindingsIn);
}

/** Every text in `value`, with the pointer to it. */
function textsIn(value: unknown, at = ''): { text: string; at: string }[] {
  if (typeof value === 'string') return [{ text: value, at }];
  if (Array.isArray(value)) return value.flatMap((item, i) => textsIn(item, `${at}/${i}`));
  return isObject(value) ? Object.entries(value).flatMap(([key, item]) => textsIn(item, `${at}/${pointerKey(key)}`)) : [];
}

/** How many requests are made for the sake of advice, and how long one is waited for: past either, nothing is said. */
const REQUESTS = 40;
const WAIT_MS = 5_000;
const UNKNOWN: Resolved = { quality: 'disconnected', reason: 'transport' };
const soon = (answer: Promise<Resolved>): Promise<Resolved> =>
  new Promise(done => {
    const late = setTimeout(() => done(UNKNOWN), WAIT_MS);
    void answer.catch(() => UNKNOWN).then(said => {
      clearTimeout(late);
      done(said);
    });
  });

/** What sources answered, each request asked once: a change is judged with what one reading of its data says, before it and after it. */
export type Answered = Map<string, Promise<Resolved>>;

/**
 * The names a board reads by that its data does not have, each where the board writes it: a source nobody has, a path or a list the
 * source does not answer, a field no item holds, an item that is not there. Advice, never a refusal — a source is asked now, and an item or a
 * field may come later. A field only some items have is not one: a source leaves out what it has no value for. Nothing is said of a source that
 * could not be reached, for nothing is known of it.
 */
export async function dataAdvice(input: Board, sources: StoreSources, answered: Answered = new Map()): Promise<BoardFinding[]> {
  const known = await sources.listSources();
  const ids = known.map(source => source.id);
  const advice: BoardFinding[] = [];
  const say = (path: string, message: string) => {
    if (!advice.some(said => said.path === path && said.message === message)) advice.push({ path, message });
  };
  const ask = (from: string, { path, timeZone, requestTime }: Pick<HttpRef, 'path' | 'timeZone' | 'requestTime'>): Promise<Resolved> => {
    const ref = { path, ...(timeZone !== undefined && { timeZone }), ...(requestTime !== undefined && { requestTime }) };
    const key = JSON.stringify([from, ref]);
    let answer = answered.get(key);
    if (!answer) answered.set(key, (answer = answered.size < REQUESTS ? soon(sources.resolve(from, ref)) : Promise.resolve(UNKNOWN)));
    return answer;
  };
  const now = Date.now();
  // The picture its viewers have, made from the same answers: a variable whose options a list gives has the value it has there.
  const { picture, variables } = await drawBoard(input, async (from, ref) => {
    if (!ids.includes(from) || !isHttpRef(ref)) return {};
    const answer = await ask(from, ref);
    if (answer.quality === 'disconnected') return { reason: answer.reason as QualityReason | undefined };
    const reading = readHttpRef(answer.value, ref, now);
    return reading.ok ? { value: reading.value } : { reason: reading.reason };
  });
  const board = expandVariables(input, variables.values);

  /** Reads already said to be wrong: what a part reads through them is wrong for that reason, which is not said again of each part. */
  const wrong = new Set<string>();
  /** The items read, by data. */
  const items = new Map<string, readonly unknown[]>();
  /** Fields already said to be missing where they are declared, by data. */
  const missing = new Set<string>();
  await Promise.all(
    Object.entries(board.data ?? {}).map(async ([name, query]) => {
      const at = `/data/${pointerKey(name)}`;
      if (!ids.includes(query.from)) {
        const named = known.filter(source => source.name.trim().toLowerCase() === query.from.trim().toLowerCase());
        say(`${at}/from`, `"${query.from}" is ${named.length === 1 ? `the name of a data source — "from" takes its id: "${named[0]!.id}"` : `no data source — "from" takes the id of one: ${some(ids)}`}. Nothing is read until it does`);
        wrong.add(name);
        return;
      }
      if (query.path === undefined) return;
      const { list, key, members, where, pivot, fields = {}, path, from, zone, now: requested } = query;
      const readOnly = (extra: object) => dataReadOf({ ...board, variables: undefined, data: { [name]: { from, path, ...(list !== undefined && { list }), ...(key !== undefined && { key }), ...(members !== undefined && { members }), ...(zone !== undefined && { zone }), ...(requested !== undefined && { now: requested }), ...extra } } } as Board, name).ref as HttpRef;
      const ref = readOnly({});
      const answer = await ask(from, ref);
      if (answer.quality === 'disconnected') {
        wrong.add(name);
        const paths = known.find(source => source.id === from)?.paths;
        if (answer.reason === 'address') say(`${at}/path`, `the source has nothing at "${path}"${paths?.length ? ` — it answers: ${some(paths)}` : answer.message ? ` — ${answer.message}` : ''}`);
        return;
      }
      const reading = readHttpRef(answer.value, ref, now);
      if (!reading.ok) {
        wrong.add(name);
        say(`${at}${list !== undefined ? '/list' : '/path'}`, reading.message);
        return;
      }
      if (reading.value === null) return;
      if (list !== undefined && !Array.isArray(reading.value)) {
        wrong.add(name);
        say(`${at}/list`, `${list === '' ? 'what the source answers is not a list' : `"${list}" is not a list in what the source answers`}${isObject(reading.value) ? ' — it is an object: "members" reads one keyed by names' : ''}`);
        return;
      }
      const rows = list !== undefined ? (reading.value as unknown[]) : [reading.value];
      // An empty list says nothing of what its items hold.
      if (rows.length === 0) return;
      items.set(name, rows);
      const lacks = (field: string, where: string, pointer = `/${pointerKey(field)}`): boolean => {
        if (rows.some(row => has(row, pointer))) return false;
        say(where, `${list !== undefined ? `no item of "${name}" has` : `"${name}" does not have`} "${pointer === `/${pointerKey(field)}` ? field : pointer}" — ${list !== undefined ? 'they have' : 'it has'}: ${fieldsIn(rows)}`);
        return true;
      };
      if (key !== undefined && lacks(key, `${at}/key`)) wrong.add(name);
      const filters = Object.keys(where ?? {}).map(field => lacks(field, `${at}/where/${pointerKey(field)}`));
      if (filters.some(Boolean)) wrong.add(name);
      else if (where !== undefined) {
        const kept = readHttpRef(answer.value, readOnly({ where }), now);
        if (kept.ok && Array.isArray(kept.value) && kept.value.length === 0) {
          wrong.add(name);
          say(`${at}/where`, `no item of "${name}" is what "where" says now — ${Object.keys(where).map(field => `${field}: ${some(rows.map(row => (isObject(row) ? row[field] : undefined)).filter(value => value !== undefined))}`).join('; ')}`);
        }
      }
      if (pivot !== undefined) {
        if ([lacks(pivot.key, `${at}/pivot/key`), lacks(pivot.value, `${at}/pivot/value`)].some(Boolean)) wrong.add(name);
        return;
      }
      for (const [field, { at: pointer }] of Object.entries(fields)) if (pointer !== '' && lacks(field, `${at}/fields/${pointerKey(field)}`, pointer)) missing.add(JSON.stringify([name, pointer ?? `/${pointerKey(field)}`]));
    })
  );

  // A canvas places the parts made per item where two fields of the item say.
  for (const [id, place] of Object.entries((board.layout as { place?: Record<string, { at?: unknown }> }).place ?? {})) {
    const data = board.parts[id]?.each;
    const rows = data === undefined ? undefined : items.get(data);
    if (rows === undefined || wrong.has(data!) || !Array.isArray(place.at)) continue;
    place.at.forEach((field, i) => {
      if (typeof field !== 'string') return;
      const pointer = board.data?.[data!]?.fields?.[field]?.at ?? `/${pointerKey(field)}`;
      if (!missing.has(JSON.stringify([data, pointer])) && !rows.some(row => has(row, pointer))) say(`/layout/place/${pointerKey(id)}/at/${i}`, `no item of "${data}" has "${field}" — they have: ${fieldsIn(rows)}`);
    });
  }

  // What each part reads, as the picture reads it: the same references its viewers' adapters are given.
  const drawn: { id: string; node: unknown }[] = picture.kind === 'canvas' ? picture.nodes.map(node => ({ id: node.id, node })) : placedAt(picture).map(({ placed }) => ({ id: placed.id, node: placed }));
  /** Per part and what it reads: the words of a reading that failed, or that one of its items gave a value. */
  const read = new Map<string, { part: string; words?: string }>();
  for (const { id, node } of drawn) {
    const id0 = Object.hasOwn(board.parts, id) ? id : id.slice(0, Math.max(id.indexOf('/'), 0));
    const part = board.parts[id0];
    if (!part) continue;
    const settings = { ...(typeof part.use === 'string' ? board.presets?.[part.use] : undefined), ...part };
    const data = /^[\w-]+/.exec(String(settings.of ?? settings.each ?? ''))?.[0];
    if (data !== undefined && wrong.has(data)) continue;
    for (const { adapter, ref, list } of bindingsIn(node)) {
      if (!ids.includes(adapter)) continue;
      const answer = await ask(adapter, ref);
      if (answer.quality === 'disconnected') continue;
      const reading = readHttpRef(answer.value, ref, now);
      if (list) {
        // A table or a chart is given the rows whole and names their fields in its mapping: those the writer named are held against the rows.
        if (!reading.ok || !Array.isArray(reading.value) || reading.value.length === 0) continue;
        const rows = reading.value as unknown[];
        const mapped = new Set(textsIn((node as { widget?: { props?: { mapping?: unknown } } }).widget?.props?.mapping).map(({ text }) => text));
        const whole = typeof settings.of === 'string' && settings.of === data;
        for (const { text, at } of textsIn(part)) {
          if (!mapped.has(text) || at === '/of' || at === '/as' || at === '/title') continue;
          const pointer = (whole ? board.data?.[data!]?.fields?.[text]?.at : undefined) ?? `/${pointerKey(text)}`;
          if (pointer === '' || missing.has(JSON.stringify([data, pointer])) || rows.some(row => has(row, pointer))) continue;
          say(`/parts/${pointerKey(id0)}${at}`, `no item of "${settings.of ?? settings.each}" has "${text}" — they have: ${fieldsIn(rows)}`);
        }
        continue;
      }
      if (data !== undefined && ref.valuePath !== undefined && missing.has(JSON.stringify([data, ref.valuePath]))) continue;
      const key = JSON.stringify([id0, adapter, ref.path, ref.valuePath]);
      const before = read.get(key);
      if (reading.ok) read.set(key, { part: id0 });
      else if (!before) read.set(key, { part: id0, words: reading.message.replace(/^valuePath "\/?([^"]*)" not found in/, '"$1" is not in') });
    }
  }
  for (const { part, words } of read.values()) if (words !== undefined) say(`/parts/${pointerKey(part)}`, words);
  return advice;
}
