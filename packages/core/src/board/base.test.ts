import { describe, expect, it } from 'vitest';
import { baseNames, differsFromBase, isOfBase, withBase, type BoardBase } from './base.js';
import { validateBoard } from './validate.js';
import type { Board } from './types.js';

const base: BoardBase = {
  board: { skin: { radius: 4 } },
  statuses: { alarm: { tone: 'alarm', label: 'Alarm' } },
  elements: { tank: { template: '<b>{{v}}</b>', props: { v: 'number' } } },
  data: { view: { from: 'plant', path: '/views/1', list: '/rows', key: 'id', fields: { state: {} } } },
  open: ['/data/view/path'],
};
const board = {
  board: { title: 'Line 3', skin: { radius: 0, frame: 'card' } },
  statuses: { alarm: { tone: 'warn', label: 'Old' }, mine: { tone: 'info' } },
  data: { view: { from: 'plant', path: '/views/2', list: '/rows', key: 'id', fields: {} } },
  parts: { t: { as: 'table', of: 'view', show: ['state'] } },
  layout: { kind: 'grid', items: ['t'] },
} as Board;

describe('what an app gives all its boards', () => {
  it('is laid over a board: the app’s names have the app’s value, the board’s own stay, and the board given is not changed', () => {
    const before = structuredClone(board);
    const laid = withBase(board, base);
    expect(laid.board).toEqual({ title: 'Line 3', skin: { radius: 4 } });
    expect(laid.statuses).toEqual({ alarm: { tone: 'alarm', label: 'Alarm' }, mine: { tone: 'info' } });
    expect(laid.elements).toEqual(base.elements);
    expect(laid.data!.view!.fields).toEqual({ state: {} });
    expect(board).toEqual(before);
    expect(validateBoard(laid).filter(i => !i.hint)).toEqual([]);
    expect(withBase(laid, base)).toEqual(laid);
  });

  it('leaves the places it says are open to the board, and gives its own where the board says nothing', () => {
    expect(withBase(board, base).data!.view!.path).toBe('/views/2');
    expect(withBase({ parts: {}, layout: { kind: 'grid', items: [] } }, base).data!.view!.path).toBe('/views/1');
    expect(isOfBase(base, '/data/view/fields/state')).toBe(true);
    expect(isOfBase(base, '/data/view/path')).toBe(false);
    expect(isOfBase(base, '/data/viewer')).toBe(false);
  });

  it('names its places, and those where a board says something else', () => {
    expect(baseNames(base)).toEqual(['/board/skin', '/statuses/alarm', '/elements/tank', '/data/view']);
    expect(baseNames({ presets: { 'a/b~c': { as: 'label' } } })).toEqual(['/presets/a~1b~0c']);
    expect(differsFromBase(board, base)).toEqual(['/board/skin', '/statuses/alarm', '/data/view']);
    expect(differsFromBase(withBase(board, base), base)).toEqual([]);
  });
});
