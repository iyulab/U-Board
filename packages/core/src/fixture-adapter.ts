import type { Adapter, ResolvedBinding } from './adapter.js';
import { isHttpRef, readHttpRef, resolvedReading } from './http-ref.js';

/** An adapter that serves fixed values, for this package's own demo app and tests — not part of the
 * published library. Its id is `fixture`; a binding's `ref` is one of the string keys below —
 * `pump-a.state` and `pump-a.load` are live, `pump-b.state` is stale (a last-known value), and any
 * other key is disconnected — and, as an HTTP connector answers a request, `/pump-a/load` answers Pump A's load by the
 * hour. Exercises the resolution and connection-quality pipeline end to end. */
export class FixtureAdapter implements Adapter {
  readonly id = 'fixture';
  private data: Record<string, ResolvedBinding> = {
    'pump-a.state': { value: 'running', quality: 'live' },
    'pump-a.load': { value: 73, quality: 'live' },
    'pump-b.state': { value: 'stopped (last known)', quality: 'stale' },
  };

  private answers: Record<string, unknown> = {
    // A crowd of 800 events in a 40 × 20 lattice over the whole map — a board with more parts than one view holds.
    '/crowd': {
      features: Array.from({ length: 800 }, (_, i) => ({
        id: `c${i}`,
        properties: { mag: 1 + (i % 9) },
        geometry: { coordinates: [-175 + (i % 40) * (350 / 39), 82 - Math.floor(i / 40) * (164 / 19), 0] },
      })),
    },
    // Ninety-six assets in rows too close for all of each to be said.
    '/assets': {
      assets: Array.from({ length: 96 }, (_, i) => ({ id: `PUMP-${100 + i}`, x: 80 + (i % 12) * 76, y: 60 + Math.floor(i / 12) * 42, load: 40 + (i % 7), status: i === 41 ? 'trip' : i === 67 ? 'high' : 'run' })),
    },
    '/pump-a/load': { value: [{ t: '09:00', load: 61 }, { t: '10:00', load: 68 }, { t: '11:00', load: 73 }, { t: '12:00', load: 70 }] },
    // Events with a position, as a GeoJSON feed gives them — one with none, one outside any map.
    '/quakes': {
      features: [
        { id: 'west', properties: { mag: 5.4 }, geometry: { coordinates: [-120, 35, 10] } },
        { id: 'east', properties: { mag: 3.1 }, geometry: { coordinates: [140, 36, 20] } },
        { id: 'south', properties: { mag: 6.8 }, geometry: { coordinates: [0, -60, 5] } },
        { id: 'unlocated', properties: { mag: 2.2 }, geometry: null },
        { id: 'offmap', properties: { mag: 4.0 }, geometry: { coordinates: [400, 0, 1] } },
      ],
    },
    // Items that each hold an address: one the page allows, one on this machine, one elsewhere, one that is no page.
    '/docs': {
      value: [
        { id: 'manual', name: 'Manual', source: { href: 'https://records.example.com/manual?rev=2#p4' } },
        { id: 'draft', name: 'Draft', source: { href: 'http://localhost:4999/draft' } },
        { id: 'other', name: 'Other', source: { href: 'https://records.example.com.elsewhere.example/x' } },
        { id: 'script', name: 'Script', source: { href: 'javascript:alert(1)' } },
      ],
    },
    // Items that each hold a list of their own — the last one's is empty.
    // More rows than a cell holds.
    '/jobs': { value: Array.from({ length: 45 }, (_, i) => ({ id: `J${i + 1}`, name: `Job ${i + 1}`, done: (i * 37) % 101 })) },
    '/wells': {
      value: [
        { id: 'n', name: 'North', drill: { depth: 120 }, alarm: 1.6, log: [{ at: '09:00', level: 1.5 }, { at: '10:00', level: 1.75 }] },
        { id: 's', name: 'South', drill: { depth: 85 }, alarm: 6.75, log: [{ at: '09:00', level: 7.25 }, { at: '10:00', level: 7 }, { at: '11:00', level: 6.5 }] },
        { id: 'e', name: 'East', drill: { depth: 240 }, alarm: 3, log: [] },
      ],
    },
  };

  async resolve(ref: unknown): Promise<ResolvedBinding> {
    if (isHttpRef(ref)) {
      const reading = Object.hasOwn(this.answers, ref.path) ? readHttpRef(this.answers[ref.path], ref, Date.now()) : undefined;
      return reading?.ok ? resolvedReading(reading) : { value: undefined, quality: 'disconnected' };
    }
    return this.data[ref as string] ?? { value: undefined, quality: 'disconnected' };
  }
}
