import { describe, expect, it } from 'vitest';
import type { Adapter, ResolvedBinding, ResolvedWidget } from '../adapter.js';
import { isHttpRef, readHttpRef, resolvedReading, type HttpRef } from '../http-ref.js';
import { describeQuality } from '../quality-text.js';
import { qualityLook } from '../quality-presentation.js';
import { resolveDocument, type ResolvedGridView } from '../resolve-document.js';
import type { GridView } from '../view-document.js';
import { toViewDocument } from './picture.js';
import type { Board } from './types.js';
import { validateBoard } from './validate.js';

const NOW = Date.parse('2026-05-01T12:00:00Z');
const board = (query: Record<string, unknown> = {}, unchanged: unknown = { since: 'changedAt', limit: 600 }, part: Record<string, unknown> = {}): Board => ({
  data: { tanks: { from: 'plant', path: '/tanks', list: '', key: 'id', time: 'at', fresh: 60, fields: { level: { unchanged }, changedAt: { at: '/meta/changed' } }, ...query } },
  parts: { s: { as: 'stat', of: 'tanks[A]', show: 'level', ...part } },
  layout: { kind: 'grid', items: ['s'] },
} as unknown as Board);
const issues = (b: Board, hint = false) => validateBoard(b).filter(i => Boolean(i.hint) === hint).map(i => i.at);
const read = async (b: Board, adapter: Adapter) => {
  const doc = await resolveDocument(toViewDocument(b, { keysOf: () => [] }) as GridView, [adapter], NOW) as ResolvedGridView;
  const { widget } = doc.items[0] as unknown as { widget: { props: { data: { value: unknown } }; quality: Record<string, string>; reasons?: Record<string, string> } };
  return { value: widget.props.data.value, quality: widget.quality['data.value'], reason: widget.reasons?.['data.value'] };
};
const plant = (changed: unknown, at = '2026-05-01T12:00:00Z'): Adapter => ({
  id: 'plant',
  resolve: async ref => {
    expect(isHttpRef(ref)).toBe(true);
    const got = readHttpRef([{ id: 'A', level: 3.2, at, meta: { changed } }], ref as HttpRef, NOW);
    return got.ok ? resolvedReading(got) : { value: undefined, quality: 'disconnected', reason: got.reason };
  },
});

describe('a value that has stayed the same for too long', () => {
  it('is stale for the reason unchanged past the limit, and the value stays', async () => {
    expect(issues(board())).toEqual([]);
    expect(await read(board(), plant('2026-05-01T11:49:00Z'))).toEqual({ value: 3.2, quality: 'stale', reason: 'unchanged' });
    expect(await read(board(), plant('2026-05-01T11:51:00Z'))).toEqual({ value: 3.2, quality: 'live', reason: undefined });
  });

  it('is late before it is unchanged', async () => {
    expect((await read(board(), plant('2026-05-01T08:00:00Z', '2026-05-01T11:00:00Z'))).reason).toBe('lagging');
  });

  it('is not judged where the source says nothing, and is refused a time that is none', async () => {
    expect((await read(board(), plant(null))).quality).toBe('live');
    expect(await read(board(), plant('soon'))).toMatchObject({ quality: 'disconnected', reason: 'format' });
  });

  it('is judged by what an adapter of one’s own says', async () => {
    const b = board({ path: undefined, ref: 'tank-a', list: undefined, key: undefined, time: undefined, fresh: undefined }, { limit: 600 }, { of: 'tanks' });
    const parsed = JSON.parse(JSON.stringify(b)) as Board;
    expect(issues(parsed)).toEqual([]);
    const own = (more: Partial<ResolvedBinding>): Adapter => ({ id: 'plant', resolve: async () => ({ value: { level: 3.2 }, quality: 'live', ...more }) });
    expect((await read(parsed, own({ unchangedSince: '2026-05-01T11:00:00Z' }))).reason).toBe('unchanged');
    expect((await read(parsed, own({}))).quality).toBe('live');
  });

  it('is judged without "since" by what the adapter has seen, and says since when', async () => {
    const b = board({}, { limit: 600 });
    expect(issues(b)).toEqual([]);
    // …with nothing to say of a "since" that is not there, whether the read has a "time" or not.
    for (const read of [b, board({ time: undefined, fresh: undefined }, { limit: 600 })]) expect(issues(read, true)).toEqual([]);
    const seen = (unchangedSince?: string): Adapter => ({ id: 'plant', resolve: async () => ({ value: 3.2, quality: 'live', observedAt: '2026-05-01T12:00:00Z', unchangedSince }) });
    expect((await read(b, seen('2026-05-01T05:00:00Z'))).reason).toBe('unchanged');
    expect((await read(b, seen())).quality).toBe('live');
    const doc = await resolveDocument(toViewDocument(b, { keysOf: () => [] }) as GridView, [seen('2026-05-01T05:00:00Z')], NOW) as ResolvedGridView;
    const { widget } = doc.items[0] as unknown as { widget: ResolvedWidget };
    expect(widget.unchangedSince).toEqual({ 'data.value': '2026-05-01T05:00:00Z' });
    expect(describeQuality(widget, { now: NOW })).toBe('stale — showing last known value (the value has stopped changing, 7 hours ago)');
  });

  it('looks like a late value, not a remembered one', () => {
    expect(qualityLook('stale', 'unchanged')).toBe('lagging');
    expect(qualityLook('stale', 'transport')).toBe('stale');
  });

  it('is refused half written, and advised where a row would not show it', () => {
    const at = '/data/tanks/fields/level/unchanged';
    expect(issues(board({}, 600))).toContain(at);
    expect(issues(board({}, { since: '/changedAt', limit: 600 }))).toContain(`${at}/since`);
    expect(issues(board({}, { since: 'changedAt', limit: 0 }))).toContain(`${at}/limit`);
    expect(issues(board({}, { since: 'at', limit: 600 }), true)).toContain(`${at}/since`);
    expect(issues(board({}, undefined, { as: 'table', of: 'tanks', show: ['level'] }), true)).toContain('/parts/s/show');
  });
});
