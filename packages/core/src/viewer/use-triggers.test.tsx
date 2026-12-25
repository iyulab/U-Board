import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTriggers, type TriggerHandlers } from './use-triggers';
import type { GridView } from '../view-document';
import type { ResolvedGridView } from '../resolve-document';

const doc: GridView = {
  kind: 'grid',
  items: [{ id: 'pump', widget: { type: 'status' } }, { id: 'valve', widget: { type: 'status' } }],
  triggers: [
    { on: { event: 'click', node: 'pump' }, do: [{ action: 'emit', name: 'pump-clicked' }, { action: 'open-link', url: 'https://cmms.example.com/assets/{{node}}' }] },
    { on: { event: 'open' }, do: [{ action: 'emit', name: 'opened' }] },
    { on: { event: 'enter', node: 'pump', state: 'fault' }, do: [{ action: 'focus', node: 'pump' }, { action: 'emit', name: 'fault' }] },
    { on: { event: 'click', node: 'valve' }, do: [{ action: 'go-to-board', board: 'b2' }, { action: 'go-to-board', board: 'b3', variables: { pump: 'P1' } }] },
  ],
};
const resolved = (pump?: string): ResolvedGridView => ({
  kind: 'grid',
  items: [
    { id: 'pump', widget: { type: 'status', props: {}, quality: {} }, ...(pump !== undefined && { state: pump }) },
    { id: 'valve', widget: { type: 'status', props: {}, quality: {} } },
  ],
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup(handlers: TriggerHandlers = {}) {
  const onTrigger = vi.fn();
  const focus = vi.fn();
  const all = { onTrigger, focus, boardId: 'b1', ...handlers };
  const hook = renderHook(({ r }) => useTriggers(doc, r, all), { initialProps: { r: resolved('ok') as ResolvedGridView | null } });
  return { hook, onTrigger, focus };
}

describe('useTriggers', () => {
  it('names the parts a click does something on', () => {
    const { hook } = setup();
    expect([...hook.result.current.activatable].sort()).toEqual(['pump', 'valve']);
  });

  it('offers a part as a button only while a click trigger of it can run — a guard shut on its own state takes it away', () => {
    const guarded: GridView = {
      kind: 'grid',
      items: doc.items,
      triggers: [{ on: { event: 'click', node: 'pump' }, when: { node: 'pump', state: 'fault' }, do: [{ action: 'emit', name: 'pump-clicked' }] }],
    };
    const hook = renderHook(({ r }) => useTriggers(guarded, r, { onTrigger: vi.fn(), boardId: 'b1' }), { initialProps: { r: resolved('ok') as ResolvedGridView | null } });
    expect([...hook.result.current.activatable]).toEqual([]);
    hook.rerender({ r: resolved('fault') });
    expect([...hook.result.current.activatable]).toEqual(['pump']);
    hook.rerender({ r: resolved('ok') });
    expect([...hook.result.current.activatable]).toEqual([]);
  });

  it('fires open once, when the board is first drawn', () => {
    const { hook, onTrigger } = setup();
    expect(onTrigger.mock.calls.map(c => c[0].name)).toEqual(['opened']);
    hook.rerender({ r: resolved('ok') });
    expect(onTrigger.mock.calls.map(c => c[0].name)).toEqual(['opened']);
  });

  it('runs a click: the host hears the event, the link opens filled in a new tab', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { hook, onTrigger } = setup();
    act(() => hook.result.current.activate('pump'));
    expect(onTrigger).toHaveBeenLastCalledWith({ name: 'pump-clicked', node: 'pump', state: 'ok', board: 'b1' });
    expect(open).toHaveBeenCalledWith('https://cmms.example.com/assets/pump', '_blank', 'noopener,noreferrer');
  });

  it('hears every click, however fast a person picks — a click is one deliberate input, not a loop', () => {
    vi.useFakeTimers({ now: 0 });
    vi.spyOn(window, 'open').mockReturnValue(null);
    const { hook, onTrigger } = setup();
    for (let i = 0; i < 3; i += 1) {
      act(() => hook.result.current.activate('pump'));
      vi.setSystemTime(100 * (i + 1));
    }
    expect(onTrigger.mock.calls.filter(c => c[0].name === 'pump-clicked')).toHaveLength(3);
  });

  it('enters a state once when it changes between draws, and brings the part into view', () => {
    vi.useFakeTimers({ now: 0 });
    const { hook, onTrigger, focus } = setup();
    hook.rerender({ r: resolved('fault') });
    expect(focus).toHaveBeenCalledWith('pump');
    expect(onTrigger).toHaveBeenLastCalledWith({ name: 'fault', node: 'pump', state: 'fault', board: 'b1' });
    // Back and forth within a second: the trigger holds.
    hook.rerender({ r: resolved('ok') });
    hook.rerender({ r: resolved('fault') });
    expect(focus).toHaveBeenCalledTimes(1);
    vi.setSystemTime(1000);
    hook.rerender({ r: resolved('ok') });
    hook.rerender({ r: resolved('fault') });
    expect(focus).toHaveBeenCalledTimes(2);
  });

  it('does not enter a state on a part that reads something else than before — only on one that still reads the same', () => {
    const reading = (path: string): GridView => ({ ...doc, items: [{ id: 'pump', widget: { type: 'status', bindings: { 'data.value': { adapter: 'plant', ref: { path } } } } }, doc.items[1]!] });
    const onTrigger = vi.fn();
    const p1 = reading('/pumps/P1');
    const p2 = reading('/pumps/P2');
    const hook = renderHook(({ d, r }) => useTriggers(d, r, { onTrigger }), { initialProps: { d: p1, r: resolved('ok') } });
    hook.rerender({ d: p2, r: resolved('ok') });
    hook.rerender({ d: p1, r: resolved('fault') });
    expect(onTrigger.mock.calls.map(c => c[0].name)).toEqual(['opened']);
    hook.rerender({ d: p1, r: resolved('ok') });
    hook.rerender({ d: p1, r: resolved('fault') });
    expect(onTrigger.mock.calls.map(c => c[0].name)).toEqual(['opened', 'fault']);
  });

  it('asks the host to go to another board, and does nothing when no host listens', () => {
    const onNavigate = vi.fn();
    const withHost = setup({ onNavigate });
    act(() => withHost.hook.result.current.activate('valve'));
    expect(onNavigate.mock.calls).toEqual([[{ board: 'b2' }], [{ board: 'b3', variables: { pump: 'P1' } }]]);
    const without = setup();
    expect(() => act(() => without.hook.result.current.activate('valve'))).not.toThrow();
  });

  it('opens no link outside the origins a host allows', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { hook } = setup({ linkOrigins: ['https://other.example.com'] });
    act(() => hook.result.current.activate('pump'));
    expect(open).not.toHaveBeenCalled();
  });
});
