import { describe, it, expect, vi } from 'vitest';
import { resolveWidget, resolveWidgetReadings, secondsFromNow, applyValueMap, deriveValue, withItemFields, writeText } from './adapter';
import type { Adapter, ResolvedBinding } from './adapter';
import type { Widget } from './view-document';

describe('a widget’s own tokens', () => {
  it('are carried to the resolved widget as they are, and absent when it has none', async () => {
    const tokens = { '--u-widget-title-scale': '1.25' };
    expect((await resolveWidget({ type: 'header', props: { data: { text: 'A' } }, tokens }, [])).tokens).toEqual(tokens);
    expect(await resolveWidget({ type: 'header', props: { data: { text: 'A' } } }, [])).not.toHaveProperty('tokens');
  });
});

class InMemoryAdapter implements Adapter {
  readonly id: string;
  private data: Map<string, ResolvedBinding>;

  constructor(id: string, data: Record<string, ResolvedBinding>) {
    this.id = id;
    this.data = new Map(Object.entries(data));
  }

  async resolve(ref: unknown): Promise<ResolvedBinding> {
    const key = ref as string;
    return this.data.get(key) ?? { value: undefined, quality: 'disconnected' };
  }
}

describe('resolveWidget', () => {
  it('returns static props unchanged for a widget with no bindings', async () => {
    const widget: Widget = { type: 'uw-metric', props: { label: 'Note' } };
    const resolved = await resolveWidget(widget, []);
    expect(resolved).toEqual({ type: 'uw-metric', props: { label: 'Note' }, quality: {} });
  });

  it('carries the widget type through unchanged', async () => {
    const widget: Widget = { type: 'gauge', props: {} };
    const resolved = await resolveWidget(widget, []);
    expect(resolved.type).toBe('gauge');
  });

  it('merges a resolved binding value into props and marks it live', async () => {
    const cmms = new InMemoryAdapter('cmms', {
      'pump-a.runningState': { value: 'running', quality: 'live' },
    });
    const widget: Widget = {
      type: 'uw-status',
      props: { label: 'Pump A' },
      bindings: { value: { adapter: 'cmms', ref: 'pump-a.runningState' } },
    };

    const resolved = await resolveWidget(widget, [cmms]);

    expect(resolved.props).toEqual({ label: 'Pump A', value: 'running' });
    expect(resolved.quality).toEqual({ value: 'live' });
  });

  it('reads an object or a list as no value for a binding that shows a text or a number, and says why', async () => {
    const source = new InMemoryAdapter('src', {
      object: { value: { flow: 128.4 }, quality: 'live' },
      list: { value: [1, 2], quality: 'live' },
      number: { value: 128.4, quality: 'live' },
      nothing: { value: null, quality: 'live' },
    });
    const widget = (ref: string, scalar?: boolean): Widget => ({
      type: 'metric',
      props: { data: { label: 'Flow', value: '—' } },
      bindings: { 'data.value': { adapter: 'src', ref, ...(scalar !== undefined && { scalar }) } },
    });
    // An object where a figure goes: the placeholder stays, and the part is disconnected for its format — not live, drawn as "[object Object]".
    const object = await resolveWidget(widget('object', true), [source]);
    expect(object.props).toEqual({ data: { label: 'Flow', value: '—' } });
    expect(object.quality).toEqual({ 'data.value': 'disconnected' });
    expect(object.reasons).toEqual({ 'data.value': 'format' });
    expect(object.messages?.['data.value']).toMatch(/an object where the part shows a text or a number — say where in the answer the value is/);
    expect((await resolveWidget(widget('list', true), [source])).messages?.['data.value']).toMatch(/a list where/);
    // A number, and nothing at all, are what such a part can show.
    expect((await resolveWidget(widget('number', true), [source])).props).toEqual({ data: { label: 'Flow', value: 128.4 } });
    expect((await resolveWidget(widget('nothing', true), [source])).quality).toEqual({ 'data.value': 'live' });
    // A binding not marked takes what the source answered, as it always has: a widget may take a structure.
    expect((await resolveWidget(widget('object'), [source])).props).toEqual({ data: { label: 'Flow', value: { flow: 128.4 } } });
  });

  it('reads anything but a list as no value for a binding that draws rows, and says what it found', async () => {
    const source = new InMemoryAdapter('src', {
      keyed: { value: { p50: 0, p90: 70, p99: 430, max: 1041 }, quality: 'live' },
      number: { value: 3, quality: 'live' },
      rows: { value: [{ a: 1 }], quality: 'live' },
      none: { value: [], quality: 'live' },
      nothing: { value: null, quality: 'live' },
    });
    const read = (ref: string) => resolveWidget({ type: 'chart.bar', props: { data: [] }, bindings: { data: { adapter: 'src', ref, list: true } } }, [source]);
    const keyed = await read('keyed');
    expect(keyed).toMatchObject({ props: { data: [] }, quality: { data: 'disconnected' }, reasons: { data: 'format' } });
    expect(keyed.messages?.data).toBe('the reading is an object with the names "p50", "p90", "p99", … where the part draws a list — point the read\'s "list" at an array, or read the object\'s members as one: "members": true, with "key" the field their names go in');
    expect((await read('number')).reasons).toEqual({ data: 'format' });
    expect(await read('rows')).toMatchObject({ props: { data: [{ a: 1 }] }, quality: { data: 'live' } });
    expect((await read('none')).quality).toEqual({ data: 'live' });
    expect((await read('nothing')).quality).toEqual({ data: 'live' });
  });

  it('reads a `$` key without writing it into the props or saying anything about the widget’s own quality', async () => {
    const source = new InMemoryAdapter('cmms', { 'pump-a.state': { value: 'running', quality: 'live' }, 'pump-a.current': { value: true, quality: 'live' } });
    const widget: Widget = {
      type: 'uw-status',
      props: { label: 'Pump A' },
      bindings: { value: { adapter: 'cmms', ref: 'pump-a.state' }, $highlight: { adapter: 'cmms', ref: 'pump-a.current' } },
    };
    const { widget: resolved, readings } = await resolveWidgetReadings(widget, [source]);
    expect(resolved.props).toEqual({ label: 'Pump A', value: 'running' });
    expect(resolved.quality).toEqual({ value: 'live' });
    expect(readings).toMatchObject({ $highlight: true, value: 'running' });
    // Not answered: no reading, and still nothing about the widget's quality.
    const unanswered = await resolveWidgetReadings({ ...widget, bindings: { value: widget.bindings!.value!, $highlight: { adapter: 'cmms', ref: 'missing' } } }, [source]);
    expect(unanswered.readings).not.toHaveProperty('$highlight');
    expect(unanswered.widget.quality).toEqual({ value: 'live' });
  });

  it('reads a field inside the value an adapter resolved with "at", and nothing there as an address it does not have', async () => {
    const host = new InMemoryAdapter('host', { 'asset-7': { value: { temp: 41.5, state: { mode: 'run' } }, quality: 'live' } });
    const widget: Widget = {
      type: 'metric',
      props: { data: { value: 0, label: '' } },
      bindings: {
        'data.value': { adapter: 'host', ref: 'asset-7', at: '/temp' },
        'data.label': { adapter: 'host', ref: 'asset-7', at: '/state/mode', map: { values: { run: 'Running' } } },
        'data.unit': { adapter: 'host', ref: 'asset-7', at: '/unit' },
      },
    };
    const resolved = await resolveWidget(widget, [host]);
    expect(resolved.props).toEqual({ data: { value: 41.5, label: 'Running' } });
    expect(resolved.quality).toEqual({ 'data.value': 'live', 'data.label': 'live', 'data.unit': 'disconnected' });
    expect(resolved.reasons).toEqual({ 'data.unit': 'address' });
  });

  it('passes through a stale last-known value from the adapter without collapsing it to disconnected', async () => {
    const cmms = new InMemoryAdapter('cmms', {
      'pump-a.runningState': { value: 'running (last known)', quality: 'stale' },
    });
    const widget: Widget = {
      type: 'uw-status',
      bindings: { value: { adapter: 'cmms', ref: 'pump-a.runningState' } },
    };

    const resolved = await resolveWidget(widget, [cmms]);

    expect(resolved.props.value).toBe('running (last known)');
    expect(resolved.quality.value).toBe('stale');
  });

  it('records the cause an adapter gives for a binding that is not live', async () => {
    const source = new InMemoryAdapter('src', {
      a: { value: undefined, quality: 'disconnected', reason: 'address' },
      b: { value: 3, quality: 'stale', reason: 'transport' },
      c: { value: 1, quality: 'live', reason: 'throttled' },
    });
    const widget: Widget = {
      type: 'gauge',
      bindings: { 'data.a': { adapter: 'src', ref: 'a' }, 'data.b': { adapter: 'src', ref: 'b' }, 'data.c': { adapter: 'src', ref: 'c' } },
    };
    const resolved = await resolveWidget(widget, [source]);
    // A cause only means something next to an abnormal reading, so one on a live reading is dropped.
    expect(resolved.reasons).toEqual({ 'data.a': 'address', 'data.b': 'transport' });
  });

  it('carries what the adapter said about a binding that is not live, and what the core itself could not read', async () => {
    const source = new InMemoryAdapter('src', {
      gone: { value: undefined, quality: 'disconnected', reason: 'address', message: 'no list at "/rooms" in the response' },
      old: { value: 3, quality: 'stale', reason: 'transport', message: 'timed out after 5 s' },
      fine: { value: 1, quality: 'live', message: 'ignored on a live reading' },
      quiet: { value: undefined, quality: 'disconnected', reason: 'auth' },
      shape: { value: { other: 1 }, quality: 'live' },
    });
    const widget: Widget = {
      type: 'gauge',
      bindings: {
        'data.a': { adapter: 'src', ref: 'gone' },
        'data.b': { adapter: 'src', ref: 'old' },
        'data.c': { adapter: 'src', ref: 'fine' },
        'data.d': { adapter: 'src', ref: 'quiet' },
        'data.e': { adapter: 'src', ref: 'shape', at: '/temp' },
      },
    };
    const resolved = await resolveWidget(widget, [source]);
    expect(resolved.messages).toEqual({
      'data.a': 'no list at "/rooms" in the response',
      'data.b': 'timed out after 5 s',
      'data.e': 'at "/temp" is not in the reading',
    });
  });

  it('carries no messages at all when no binding had one', async () => {
    const resolved = await resolveWidget({ type: 'gauge', bindings: { 'data.value': { adapter: 'missing', ref: 'x' } } }, []);
    expect('messages' in resolved).toBe(false);
  });

  it('carries no reasons at all when no binding reported a cause', async () => {
    const widget: Widget = { type: 'gauge', bindings: { 'data.value': { adapter: 'missing', ref: 'x' } } };
    const resolved = await resolveWidget(widget, []);
    // No matching adapter says nothing about why — the host may simply not have wired one.
    expect(resolved).toEqual({ type: 'gauge', props: {}, quality: { 'data.value': 'disconnected' } });
    expect('reasons' in resolved).toBe(false);
  });

  it('keeps the static default when an adapter reports a binding disconnected, whatever value it returns', async () => {
    const source = new InMemoryAdapter('src', {
      missing: { value: undefined, quality: 'disconnected', reason: 'address' },
      leftover: { value: 7, quality: 'disconnected' },
    });
    const widget: Widget = {
      type: 'gauge',
      props: { data: { value: '--', max: '--' } },
      bindings: { 'data.value': { adapter: 'src', ref: 'missing' }, 'data.max': { adapter: 'src', ref: 'leftover' } },
    };

    const resolved = await resolveWidget(widget, [source]);

    // A disconnected reading has no current value to show — the placeholder the author set stays,
    // and the cause still comes through for the renderer to explain it.
    expect(resolved.props).toEqual({ data: { value: '--', max: '--' } });
    expect(resolved.quality).toEqual({ 'data.value': 'disconnected', 'data.max': 'disconnected' });
    expect(resolved.reasons).toEqual({ 'data.value': 'address' });
  });

  it('adds no key for a disconnected binding that has no static default', async () => {
    const source = new InMemoryAdapter('src', { missing: { value: undefined, quality: 'disconnected' } });
    const widget: Widget = { type: 'status', props: { data: { label: 'Pump A' } }, bindings: { 'data.value': { adapter: 'src', ref: 'missing' } } };

    const resolved = await resolveWidget(widget, [source]);

    expect(resolved.props).toStrictEqual({ data: { label: 'Pump A' } });
  });

  it('marks a binding disconnected and leaves props untouched when no adapter matches its id', async () => {
    const widget: Widget = {
      type: 'uw-status',
      props: { value: 'last-known' },
      bindings: { value: { adapter: 'missing-adapter', ref: 'x' } },
    };

    const resolved = await resolveWidget(widget, []);

    expect(resolved.props.value).toBe('last-known');
    expect(resolved.quality.value).toBe('disconnected');
  });

  it('reports disconnected instead of throwing when an adapter rejects', async () => {
    const flaky: Adapter = {
      id: 'flaky',
      resolve: async () => {
        throw new Error('network timeout');
      },
    };
    const widget: Widget = {
      type: 'uw-status',
      props: { value: 'last-known' },
      bindings: { value: { adapter: 'flaky', ref: 'x' } },
    };

    const resolved = await resolveWidget(widget, [flaky]);

    expect(resolved.props.value).toBe('last-known');
    expect(resolved.quality.value).toBe('disconnected');
  });

  it('does not let one binding rejecting stop the others from resolving', async () => {
    const flaky: Adapter = {
      id: 'flaky',
      resolve: async () => {
        throw new Error('network timeout');
      },
    };
    const cmms = new InMemoryAdapter('cmms', { temp: { value: 42, quality: 'live' } });
    const widget: Widget = {
      type: 'uw-metric',
      bindings: {
        broken: { adapter: 'flaky', ref: 'x' },
        ok: { adapter: 'cmms', ref: 'temp' },
      },
    };

    const resolved = await resolveWidget(widget, [flaky, cmms]);

    expect(resolved.quality).toEqual({ broken: 'disconnected', ok: 'live' });
    expect(resolved.props.ok).toBe(42);
  });

  it('resolves multiple bindings against different adapters concurrently', async () => {
    const cmms = new InMemoryAdapter('cmms', {
      temp: { value: 42, quality: 'live' },
    });
    const weather = new InMemoryAdapter('weather', {
      outsideTemp: { value: 18, quality: 'live' },
    });
    const widget: Widget = {
      type: 'uw-metric',
      bindings: {
        insideTemp: { adapter: 'cmms', ref: 'temp' },
        outsideTemp: { adapter: 'weather', ref: 'outsideTemp' },
      },
    };

    const resolved = await resolveWidget(widget, [cmms, weather]);

    expect(resolved.props).toEqual({ insideTemp: 42, outsideTemp: 18 });
    expect(resolved.quality).toEqual({ insideTemp: 'live', outsideTemp: 'live' });
  });

  it('does not add a quality entry for props that have no binding', async () => {
    const widget: Widget = { type: 'uw-metric', props: { label: 'static' } };
    const resolved = await resolveWidget(widget, []);
    expect(resolved.quality).toEqual({});
    expect('label' in resolved.quality).toBe(false);
  });

  it('resolves a dotted binding path into a nested field without disturbing its siblings', async () => {
    const cmms = new InMemoryAdapter('cmms', { state: { value: 'running', quality: 'live' } });
    const widget: Widget = {
      type: 'status',
      props: { data: { label: 'Pump A' } },
      bindings: { 'data.status': { adapter: 'cmms', ref: 'state' } },
    };

    const resolved = await resolveWidget(widget, [cmms]);

    expect(resolved.props).toEqual({ data: { label: 'Pump A', status: 'running' } });
    expect(resolved.quality).toEqual({ 'data.status': 'live' });
  });

  it('does not mutate the original widget when resolving a nested binding path', async () => {
    const cmms = new InMemoryAdapter('cmms', { state: { value: 'running', quality: 'live' } });
    const originalData = { label: 'Pump A' };
    const widget: Widget = {
      type: 'status',
      props: { data: originalData },
      bindings: { 'data.status': { adapter: 'cmms', ref: 'state' } },
    };

    await resolveWidget(widget, [cmms]);

    expect(originalData).toEqual({ label: 'Pump A' });
    expect('status' in originalData).toBe(false);
  });
  it('writes through a numeric path segment into an array without turning it into an object', async () => {
    const cmms = new InMemoryAdapter('cmms', { load: { value: 9, quality: 'live' } });
    const items = [{ v: 0 }, { v: 0 }];
    const widget: Widget = { type: 'chart.bar', props: { items }, bindings: { 'items.1.v': { adapter: 'cmms', ref: 'load' } } };

    const resolved = await resolveWidget(widget, [cmms]);

    expect(resolved.props).toEqual({ items: [{ v: 0 }, { v: 9 }] });
    expect(Array.isArray(resolved.props.items)).toBe(true);
    expect(items).toEqual([{ v: 0 }, { v: 0 }]);
  });
});

describe('deriveValue', () => {
  const items = [{ kind: 'pump', state: 'run', flow: 40, at: { rack: 'A' } }, { kind: 'pump', state: 'trip', flow: '0' }, { kind: 'fan', state: 'run', flow: 'n/a' }, { kind: 'pump', state: 'run', flow: 20.5 }];

  it('counts the items, or the items equal to where', () => {
    expect(deriveValue({ op: 'count' }, items)).toBe(4);
    expect(deriveValue({ op: 'count', where: { kind: 'pump', state: 'run' } }, items)).toBe(2);
    expect(deriveValue({ op: 'count', where: { '/at/rack': 'A' } }, items)).toBe(1);
    expect(deriveValue({ op: 'count', where: { kind: 'valve' } }, items)).toBe(0);
  });

  it('does not count a `null` where an item would be — a list a source cuts or pads — not even for what a field is not', () => {
    const padded = [null, ...items, null, undefined];
    expect(deriveValue({ op: 'count' }, padded)).toBe(4);
    expect(deriveValue({ op: 'count', where: { kind: { not: 'pump' } } }, padded)).toBe(1);
    expect(deriveValue({ op: 'sum', field: 'flow' }, padded)).toBe(60.5);
  });

  it('counts the items a field is not, or is one of', () => {
    expect(deriveValue({ op: 'count', where: { kind: { not: 'pump' } } }, items)).toBe(1);
    expect(deriveValue({ op: 'count', where: { kind: { in: ['pump', 'fan'] }, state: { not: 'trip' } } }, items)).toBe(3);
    expect(deriveValue({ op: 'count', where: { '/at/rack': { not: 'A' } } }, items)).toBe(3);
  });

  it('takes the sum, smallest, largest and mean of the numbers a field holds — a number in text counts, text that is not one does not', () => {
    expect(deriveValue({ op: 'sum', field: 'flow' }, items)).toBe(60.5);
    expect(deriveValue({ op: 'min', field: 'flow' }, items)).toBe(0);
    expect(deriveValue({ op: 'max', field: 'flow' }, items)).toBe(40);
    expect(deriveValue({ op: 'avg', field: 'flow', where: { kind: 'pump' } }, items)).toBeCloseTo(20.1667, 3);
  });

  it('gives a count and a sum of nothing 0, and no value for the smallest, largest and mean of nothing — or of a value that is no list', () => {
    expect(deriveValue({ op: 'count' }, [])).toBe(0);
    expect(deriveValue({ op: 'sum', field: 'flow' }, [])).toBe(0);
    for (const op of ['min', 'max', 'avg'] as const) expect(deriveValue({ op, field: 'flow' }, [{ flow: 'n/a' }])).toBeUndefined();
    expect(deriveValue({ op: 'count' }, { value: [] })).toBeUndefined();
  });

  it('reads a binding whole and writes the number — and reads disconnected, for an address that is not there, when there is none', async () => {
    const source = new InMemoryAdapter('s', { all: { value: items, quality: 'stale', observedAt: '2026-10-30T01:00:00Z' }, none: { value: [], quality: 'live' } });
    const widget = (ref: string, op: 'count' | 'max'): Widget => ({ type: 'uw-stat', bindings: { value: { adapter: 's', ref, derive: op === 'count' ? { op } : { op, field: 'flow' } } } });
    const counted = await resolveWidget(widget('all', 'count'), [source]);
    expect(counted.props).toMatchObject({ value: 4 });
    expect(counted.quality).toEqual({ value: 'stale' });
    expect(counted.observedAt).toEqual({ value: '2026-10-30T01:00:00Z' });
    const nothing = await resolveWidget(widget('none', 'max'), [source]);
    expect(nothing.quality).toEqual({ value: 'disconnected' });
    expect(nothing.reasons).toEqual({ value: 'address' });
  });
});

describe('resolveWidget observedAt', () => {
  const at = '2026-10-04T09:00:00.000Z';
  const fixed = (id: string, reading: ResolvedBinding): Adapter => ({ id, resolve: async () => reading });

  it('records when each live or stale value was observed, per prop path', async () => {
    const widget: Widget = {
      type: 'status',
      bindings: { 'data.value': { adapter: 'live', ref: 'a' }, 'data.limit': { adapter: 'stale', ref: 'b' } },
    };
    const resolved = await resolveWidget(widget, [
      fixed('live', { value: 1, quality: 'live', observedAt: at }),
      fixed('stale', { value: 2, quality: 'stale', reason: 'transport', observedAt: '2026-10-01T00:00:00.000Z' }),
    ]);
    expect(resolved.observedAt).toEqual({ 'data.value': at, 'data.limit': '2026-10-01T00:00:00.000Z' });
  });

  it('ignores observedAt on a disconnected reading, and is absent when no adapter reports one', async () => {
    const widget: Widget = { type: 'status', bindings: { 'data.value': { adapter: 'gone', ref: 'a' } } };
    const disconnected = await resolveWidget(widget, [fixed('gone', { value: undefined, quality: 'disconnected', observedAt: at })]);
    expect(disconnected.observedAt).toBeUndefined();
    const unknown = await resolveWidget(widget, [fixed('gone', { value: 1, quality: 'live' })]);
    expect('observedAt' in unknown).toBe(false);
  });
});

describe('value maps', () => {
  // A source speaks its own vocabulary ("Fault", 3, true); a widget prop wants its own (a status
  // tone). A binding's map translates one into the other, before the value reaches the props.
  const levels = { values: { Fault: 'alarm', Running: 'ok', '3': 'warn', true: 'info', null: 'idle' }, otherwise: 'idle' };

  it('looks a value up by its text, for strings, numbers, booleans and null', () => {
    expect(applyValueMap(levels, 'Fault')).toBe('alarm');
    expect(applyValueMap(levels, 3)).toBe('warn');
    expect(applyValueMap(levels, true)).toBe('info');
    expect(applyValueMap(levels, null)).toBe('idle');
  });

  it('answers a value with no entry with `otherwise`, and passes it through when there is none', () => {
    expect(applyValueMap(levels, 'Idle')).toBe('idle');
    expect(applyValueMap({ values: { Fault: 'alarm' } }, 'Idle')).toBe('Idle');
    expect(applyValueMap({ values: { Fault: 'error' } }, { nested: 1 })).toEqual({ nested: 1 });
  });

  it('passes the value through a map that is not one — a document that was never validated', () => {
    expect(applyValueMap({} as never, 'Fault')).toBe('Fault');
    expect(applyValueMap({ values: null } as never, 'Fault')).toBe('Fault');
  });

  describe('ranges', () => {
    // A bearing temperature: alarm at 80 and above, warning from 70, normal below.
    const temp = {
      ranges: [{ min: 80, value: 'error' }, { min: 70, max: 80, value: 'warning' }, { max: 70, value: 'success' }],
      otherwise: 'neutral',
    };

    it('gives a number the first range it falls in — min included, max not', () => {
      expect(applyValueMap(temp, 92.5)).toBe('error');
      expect(applyValueMap(temp, 80)).toBe('error');
      expect(applyValueMap(temp, 79.99)).toBe('warning');
      expect(applyValueMap(temp, 70)).toBe('warning');
      expect(applyValueMap(temp, -5)).toBe('success');
    });

    it('reads text that is a number as one, and nothing else', () => {
      expect(applyValueMap(temp, ' 92.5 ')).toBe('error');
      expect(applyValueMap(temp, '1e2')).toBe('error');
      expect(applyValueMap(temp, '-.5')).toBe('success');
      expect(applyValueMap(temp, '+75')).toBe('warning');
      for (const notANumber of ['', '  ', 'hot', '0x10', '0b11', '85 C', '1e999', true, null, NaN, Infinity, [85], { v: 85 }]) {
        expect(applyValueMap(temp, notANumber)).toBe('neutral');
      }
    });

    it('takes the first match when ranges overlap', () => {
      expect(applyValueMap({ ranges: [{ min: 0, value: 'a' }, { min: 50, value: 'b' }] }, 60)).toBe('a');
    });

    it('lets an exact value win over a range, and passes through a number no range holds', () => {
      const map = { values: { '0': 'off' }, ranges: [{ min: 0, max: 10, value: 'low' }] };
      expect(applyValueMap(map, 0)).toBe('off');
      expect(applyValueMap(map, 5)).toBe('low');
      expect(applyValueMap(map, 50)).toBe(50);
    });

    it('ignores a range with no numeric bound — a document that was never validated', () => {
      expect(applyValueMap({ ranges: [{ value: 'x' }, { min: '5', value: 'y' }, null] } as never, 7)).toBe(7);
    });
  });

  it('only looks up an entry the map itself has — never one inherited from Object', () => {
    expect(applyValueMap({ values: { Fault: 'error' } }, 'toString')).toBe('toString');
  });

  it('gives each item of a bound list the fields its rows are coloured by, beside the source words', async () => {
    const plant = new InMemoryAdapter('plant', {
      rows: { value: [{ id: 'P1', state: 'run' }, { id: 'P2', state: 'trip' }, 'note'], quality: 'live' },
    });
    const widget: Widget = {
      type: 'list',
      props: { data: [] },
      bindings: { data: { adapter: 'plant', ref: 'rows', itemFields: { tone: { from: 'state', map: { values: { run: 'ok', trip: 'alarm' }, otherwise: 'off' } } } } },
    };
    expect((await resolveWidget(widget, [plant])).props.data).toEqual([{ id: 'P1', state: 'run', tone: 'ok' }, { id: 'P2', state: 'trip', tone: 'alarm' }, 'note']);
    expect(withItemFields({ tone: { from: 'state', map: { values: {} } } }, 'not a list')).toBe('not a list');
    expect(withItemFields({ label: { from: 'id' } }, [{ id: 'P1' }])).toEqual([{ id: 'P1', label: 'P1' }]);
    expect(withItemFields({ label: { from: 'id' } }, { id: 'P1' })).toEqual({ id: 'P1', label: 'P1' });
  });

  it('names a list of codes element by element and reads it as one text; an unmapped list and a list of objects stay as they are', () => {
    const names = { values: { erp: 'ERP', wms: 'WMS' }, otherwise: 'Other' };
    const items = [
      { id: 'D1', sources: ['erp', 'wms'] },
      { id: 'D2', sources: ['wms', 'mes'] },
      { id: 'D3', sources: [] },
      { id: 'D4', sources: 'erp' },
    ];
    const gained = withItemFields({ shown: { from: 'sources', map: names } }, items) as Record<string, unknown>[];
    expect(gained.map(i => i.shown)).toEqual(['ERP · WMS', 'WMS · Other', '', 'ERP']);
    // Without `otherwise` a code the map does not name is shown as the source wrote it, as a lone value is.
    const open = withItemFields({ shown: { from: 'sources', map: { values: { erp: 'ERP' } } } }, items) as Record<string, unknown>[];
    expect(open.map(i => i.shown)).toEqual(['ERP · wms', 'wms · mes', '', 'ERP']);
    // A field with no map keeps its list (numbers a part draws as a line); a list of objects is not codes.
    const plain = withItemFields({ same: { from: 'sources' } }, [{ sources: ['erp', 'wms'] }]) as Record<string, unknown>[];
    expect(plain[0].same).toEqual(['erp', 'wms']);
    const objects = withItemFields({ shown: { from: 'sources', map: names } }, [{ sources: [{ code: 'erp' }] }]) as Record<string, unknown>[];
    expect(objects[0].shown).toBe('Other');
  });

  it('reads an item field by a JSON Pointer when `from` starts with a slash, nothing where the item has none', () => {
    const items = [{ id: 'q1', properties: { mag: 4.5, tags: ['a', 'b'] } }, { id: 'q2' }, { id: 'q3', properties: null }];
    const gained = withItemFields({ mag: { from: '/properties/mag' }, first: { from: '/properties/tags/0' }, band: { from: '/properties/mag', map: { ranges: [{ min: 4, value: 'strong' }], otherwise: 'weak' } } }, items) as Record<string, unknown>[];
    expect(gained[0]).toMatchObject({ mag: 4.5, first: 'a', band: 'strong' });
    expect(gained[1]).toMatchObject({ mag: undefined, first: undefined });
    expect(gained[2]).toMatchObject({ mag: undefined });
    // A key that merely contains a slash is not a pointer; only a leading one is.
    expect(withItemFields({ x: { from: 'a/b' } }, [{ 'a/b': 1 }])).toEqual([{ 'a/b': 1, x: 1 }]);
  });

  it('writes the item it read into a text, its fields in the template value grammar', async () => {
    const port = new InMemoryAdapter('port', { b1: { value: { vessel: 'HMM Algeciras', draft: 14.567, teu: 23964, state: 'work' }, quality: 'live' } });
    const widget: Widget = {
      type: 'status-card',
      props: { data: { title: 'Berth 1' } },
      bindings: {
        'data.title': {
          adapter: 'port', ref: 'b1',
          itemFields: { 'state$name': { from: 'state', map: { values: { work: 'Working' } } } },
          text: 'Berth 1 · {{vessel}} · {{draft | fixed:1}} m · {{teu | grouped:0}} TEU · {{state$name}}{{missing}}',
        },
      },
    };
    expect((await resolveWidget(widget, [port])).props.data).toEqual({ title: 'Berth 1 · HMM Algeciras · 14.6 m · 23,964 TEU · Working' });
    expect(writeText('{{.}} pumps', 4)).toBe('4 pumps');
    expect(writeText('{{#rows}}x{{/rows}} and {{a}}', { a: 1 })).toBe(' and 1');
  });

  it('maps a bound value before it reaches the props, live or stale, and leaves a disconnected one alone', async () => {
    const plant = new InMemoryAdapter('plant', {
      a: { value: 'Fault', quality: 'live' },
      b: { value: 'Running', quality: 'stale' },
      c: { value: 'Fault', quality: 'disconnected' },
    });
    const widget = (ref: string): Widget => ({
      type: 'status',
      props: { data: { label: 'Pump', tone: 'idle', value: '?' } },
      bindings: {
        'data.value': { adapter: 'plant', ref },
        'data.tone': { adapter: 'plant', ref, map: levels },
      },
    });
    expect((await resolveWidget(widget('a'), [plant])).props.data).toEqual({ label: 'Pump', tone: 'alarm', value: 'Fault' });
    expect((await resolveWidget(widget('b'), [plant])).props.data).toEqual({ label: 'Pump', tone: 'ok', value: 'Running' });
    const disconnected = await resolveWidget(widget('c'), [plant]);
    expect(disconnected.props.data).toEqual({ label: 'Pump', tone: 'idle', value: '?' });
    expect(disconnected.quality['data.tone']).toBe('disconnected');
  });
});


describe('a value map read against the clock', () => {
  const NOW = Date.parse('2026-10-23T03:00:00Z');
  it('tells the seconds from now to a time, negative once it has passed', () => {
    expect(secondsFromNow('2026-10-23T03:01:00Z', NOW)).toBe(60);
    expect(secondsFromNow('2026-10-23T02:59:00Z', NOW)).toBe(-60);
    expect(secondsFromNow(NOW / 1000 + 30, NOW)).toBe(30);
    expect(secondsFromNow(NOW + 5000, NOW)).toBe(5);
    expect(secondsFromNow(String(NOW / 1000 - 10), NOW)).toBe(-10);
    expect(secondsFromNow('soon', NOW)).toBeUndefined();
    expect(secondsFromNow('', NOW)).toBeUndefined();
    expect(secondsFromNow(null, NOW)).toBeUndefined();
    expect(secondsFromNow(true, NOW)).toBeUndefined();
  });

  it('applies the ranges over those seconds, and the value passes where it is no time and nothing else is named', () => {
    const map = { relativeTo: 'now' as const, ranges: [{ max: 0, value: 'past' }, { min: 0, max: 600, value: 'soon' }], otherwise: 'later' };
    expect(applyValueMap(map, '2026-10-23T02:00:00Z', NOW)).toBe('past');
    expect(applyValueMap(map, '2026-10-23T03:05:00Z', NOW)).toBe('soon');
    expect(applyValueMap(map, '2026-10-23T04:00:00Z', NOW)).toBe('later');
    expect(applyValueMap(map, 'never', NOW)).toBe('later');
    expect(applyValueMap({ relativeTo: 'now', ranges: [{ max: 0, value: 'past' }] }, 'never', NOW)).toBe('never');
    // A map without it reads the number itself, as before.
    expect(applyValueMap({ ranges: [{ max: 0, value: 'low' }, { min: 0, value: 'high' }] }, 5, NOW)).toBe('high');
  });

  it('reads a list item against the same moment as the binding, however long the source takes to answer', async () => {
    vi.useFakeTimers({ now: NOW });
    try {
      // The source answers an hour late: a clock read after the answer would put the item's time (30 minutes ahead) in the past.
      const slow: Adapter = {
        id: 'plant',
        async resolve(): Promise<ResolvedBinding> {
          vi.setSystemTime(NOW + 3_600_000);
          return { value: [{ at: '2026-10-23T03:30:00Z' }], quality: 'live' };
        },
      };
      const map = { relativeTo: 'now' as const, ranges: [{ max: 0, value: 'past' }, { min: 0, max: 3600, value: 'soon' }], otherwise: 'later' };
      const widget: Widget = {
        type: 'list',
        props: { data: [] },
        bindings: { data: { adapter: 'plant', ref: 'rows', itemFields: { when: { from: 'at', map } } } },
      };
      const resolved = await resolveWidget(widget, [slow]);
      expect(resolved.props.data).toEqual([{ at: '2026-10-23T03:30:00Z', when: 'soon' }]);
      // Given a moment, the item reads that one.
      expect(withItemFields({ when: { from: 'at', map } }, [{ at: '2026-10-23T03:30:00Z' }], NOW + 3_600_000)).toEqual([{ at: '2026-10-23T03:30:00Z', when: 'past' }]);
    } finally {
      vi.useRealTimers();
    }
  });

describe('what a reading says about its value (meta)', () => {
  const widget: Widget = { type: 'metric', props: {}, bindings: { 'data.value': { adapter: 'a', ref: 'x' }, 'data.limit': { adapter: 'a', ref: 'y' }, '$reading': { adapter: 'a', ref: 'x' } } };
  const adapter = (readings: Record<string, ResolvedBinding>) => new InMemoryAdapter('a', readings);

  it('is carried per bound prop, for the readings that have some', async () => {
    const resolved = await resolveWidget(widget, [adapter({ x: { value: 4, quality: 'live', meta: { source: 'sensor 14', calibrated: true } }, y: { value: 9, quality: 'stale' } })]);
    expect(resolved.meta).toEqual({ 'data.value': { source: 'sensor 14', calibrated: true } });
  });

  it('is kept for a stale reading, dropped for a disconnected one, and has nothing to say when no reading gave any', async () => {
    const stale = await resolveWidget(widget, [adapter({ x: { value: 4, quality: 'stale', meta: { from: 'cache' } }, y: { value: 1, quality: 'disconnected', meta: { from: 'nowhere' } } })]);
    expect(stale.meta).toEqual({ 'data.value': { from: 'cache' } });
    expect(await resolveWidget(widget, [adapter({ x: { value: 4, quality: 'live' }, y: { value: 1, quality: 'live' } })])).not.toHaveProperty('meta');
  });

  it('keeps only words, numbers and yes/no values — whatever else the adapter hands over is left out', async () => {
    const odd = { value: 4, quality: 'live', meta: { ok: 'kept', nested: { deep: 1 }, list: [1], nothing: null } } as unknown as ResolvedBinding;
    expect((await resolveWidget(widget, [adapter({ x: odd, y: odd })])).meta).toEqual({ 'data.value': { ok: 'kept' }, 'data.limit': { ok: 'kept' } });
  });

  it('is not kept for a reading-only key, which says nothing about the widget’s own values', async () => {
    const only: Widget = { type: 'metric', props: {}, bindings: { $reading: { adapter: 'a', ref: 'x' } } };
    expect(await resolveWidget(only, [adapter({ x: { value: 4, quality: 'live', meta: { source: 'sensor 14' } } })])).not.toHaveProperty('meta');
  });
});
});
