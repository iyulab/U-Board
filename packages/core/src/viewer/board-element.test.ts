import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Board } from '../board/types.js';
import '../element-entry.js';
import type { UBoardView } from './board-element.js';

const board = (title: string): Board => ({
  board: { title }, data: { all: { from: 'here', path: '/all', fields: { n: { at: '/n' } } } },
  parts: { a: { as: 'label', title } }, layout: { kind: 'grid', items: ['a'] },
});
const adapters = [{ id: 'here', resolve: async () => ({ value: 1, quality: 'connected' as const }) }] as unknown as UBoardView['adapters'];
const mounted = (given: Partial<UBoardView> = {}) => {
  const view = document.createElement('u-board-view');
  Object.assign(view, { adapters, board: board('Plant'), ...given });
  document.body.append(view);
  return view;
};
const drawn = (view: UBoardView) => vi.waitFor(() => { const at = view.querySelector('.ub-viewer'); if (!at || at.querySelector('[aria-busy]')) throw new Error('not drawn'); return at; });

afterEach(() => document.body.replaceChildren());

describe('<u-board-view>', () => {
  it('draws nothing until it has a board, then the board', async () => {
    const view = mounted({ board: undefined });
    await Promise.resolve();
    expect(view.childElementCount).toBe(0);
    view.board = board('Plant');
    await drawn(view);
  });

  it('takes what was set on it before it was defined', async () => {
    const view = mounted({ board: undefined });
    view.remove();
    // what an element not yet defined is: one with a field of its own, under the accessor
    Object.defineProperty(view, 'board', { value: board('Early'), configurable: true, writable: true, enumerable: true });
    document.body.append(view);
    await drawn(view);
    expect(Object.hasOwn(view, 'board')).toBe(false);
    expect(view.board?.board?.title).toBe('Early');
  });

  it('reads its id and its interval from attributes too, and its name from aria-label', async () => {
    const view = mounted();
    view.setAttribute('board-id', 'b1');
    view.setAttribute('poll-interval-ms', '5000');
    view.setAttribute('aria-label', 'Line 1');
    expect([view.boardId, view.pollIntervalMs]).toEqual(['b1', 5000]);
    view.removeAttribute('poll-interval-ms');
    expect(view.pollIntervalMs).toBeUndefined();
    await drawn(view);
    await vi.waitFor(() => expect(view.querySelector('.ub-viewer [aria-label="Line 1"]')).not.toBeNull());
  });

  it('tells what each part shows as an event', async () => {
    const heard = vi.fn();
    const view = document.createElement('u-board-view');
    view.addEventListener('u-board-state', event => heard(Object.keys(event.detail)));
    Object.assign(view, { adapters, board: board('Plant') });
    document.body.append(view);
    await vi.waitFor(() => expect(heard).toHaveBeenCalled());
  });

  it('keeps its drawing when it is moved and lets go of it when it is taken out', async () => {
    const view = mounted();
    const before = await drawn(view);
    document.body.append(document.createElement('div'));
    document.body.lastElementChild!.append(view);
    await Promise.resolve();
    expect(view.querySelector('.ub-viewer')).toBe(before);
    view.remove();
    await vi.waitFor(() => expect(view.childElementCount).toBe(0));
    document.body.append(view);
    await drawn(view);
  });
});
