import { describe, expect, it } from 'vitest';
import { applyJsonPatch } from '@iyulab/u-board/domain';
import { completePatch, overwritten } from './patch-completion.js';

const blank = { parts: {}, layout: { kind: 'canvas', size: [1600, 900], place: {} } };

describe('completePatch', () => {
  const applied = (document: unknown, patch: unknown[]) => applyJsonPatch(document, completePatch(document, patch) as never) as Record<string, any>;

  it('adds into a section a new board does not have yet, one operation for one', () => {
    const patch = [{ op: 'add', path: '/data/pumps', value: { from: 's' } }, { op: 'add', path: '/data/tanks', value: { from: 's' } }, { op: 'add', path: '/layout/shapes/a~1b', value: { box: [0, 0, 1, 1] } }];
    expect(completePatch(blank, patch)).toHaveLength(3);
    const board = applied(blank, patch);
    expect(Object.keys(board.data)).toEqual(['pumps', 'tanks']);
    expect(Object.keys(board.layout.shapes)).toEqual(['a/b']);
  });

  it('sets a member that "replace" names and is not there, and keeps the replacement of one that is', () => {
    expect(applied(blank, [{ op: 'replace', path: '/board', value: { title: 'A' } }, { op: 'replace', path: '/board/title', value: 'B' }]).board).toEqual({ title: 'B' });
  });

  it('leaves the rest to be refused: a missing part, a list, an operation that is none', () => {
    for (const operation of [{ op: 'add', path: '/parts/pump/title', value: 'A' }, { op: 'remove', path: '/data/pumps' }, { op: 'replace', path: '/nothing/here', value: 1 }, null, { op: 'add', path: '/data/x' }]) {
      expect(completePatch(blank, [operation])).toEqual([operation]);
    }
    expect(completePatch(blank, 'text')).toBe('text');
  });
});

describe('overwritten', () => {
  it('names what a whole section set again took out, and nothing that a later operation put back', () => {
    const before = { ...blank, elements: { head: {}, bed: {} } };
    const said = (patch: unknown[]) => overwritten(before, applyJsonPatch(before, patch as never), patch);
    expect(said([{ op: 'add', path: '/elements', value: { bed: {}, hero: {} } }])).toEqual([{ path: '/elements', message: expect.stringContaining('took out what it held: "head" — ') }]);
    expect(said([{ op: 'add', path: '/elements', value: { hero: {} } }, { op: 'add', path: '/elements/head', value: {} }, { op: 'add', path: '/elements/bed', value: {} }])).toEqual([]);
    expect(said([{ op: 'add', path: '/elements/hero', value: {} }])).toEqual([]);
  });
});
