import { describe, expect, it } from 'vitest';
import type { Board } from '@iyulab/u-board/domain';
import { DocumentBoardStore, type DocumentBoardOptions } from './document-board.js';
import { REVISION_LIMIT, boardChanges, type BoardRevision } from './history.js';
import { boardTools } from './tools-entry.js';

const plant = (): Board => ({
  parts: { name: { as: 'label', title: 'Plant' }, note: { as: 'label', title: 'Line 3' } },
  layout: { kind: 'canvas', size: [600, 400], place: { name: [10, 10, 200, 40], note: [10, 60, 200, 40] } },
}) as unknown as Board;

/** The tools of a store over `plant`, each called by name; an answer is its JSON, a refusal its words. */
function openPlant(options: DocumentBoardOptions = {}) {
  const store = new DocumentBoardStore(plant(), options);
  const tools = boardTools(store, { bundle: true, history: true });
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const tool = tools.find(t => t.name === name)!;
    const { content, isError } = await tool.run(tool.inputSchema.parse(args) as never);
    const text = content.map(c => ('text' in c ? c.text : '')).join('');
    return isError ? { refused: text } : JSON.parse(text);
  };
  return { store, call };
}
const retitle = (title: string) => [{ op: 'replace', path: '/parts/name/title', value: title }];

describe('where two revisions of a board differ', () => {
  it('names each part, place and read on its own, and which members of it changed', () => {
    const after = plant() as unknown as { parts: Record<string, unknown>; layout: { place: Record<string, unknown> }; data?: unknown };
    after.parts['name'] = { as: 'label', title: 'Works' };
    after.parts['a/b'] = { as: 'label', title: 'New' };
    delete after.parts['note'];
    after.layout.place['name'] = [10, 10, 400, 40];
    after.data = { line: { from: 'farm', path: '/line' } };
    expect(boardChanges(plant(), after as unknown as Board)).toEqual([
      { path: '/parts/name', change: 'changed', members: ['title'] },
      { path: '/parts/note', change: 'removed' },
      { path: '/parts/a~1b', change: 'added' },
      { path: '/layout/place/name', change: 'changed' },
      { path: '/data/line', change: 'added' },
    ]);
  });

  it('sees no change in the order an object is written in', () => {
    const { parts, layout } = plant();
    expect(boardChanges(plant(), { layout, parts } as Board)).toEqual([]);
  });
});

describe('going back', () => {
  it('undoes everything since a revision in one step, as a new revision that can itself be gone back on', async () => {
    const { store, call } = openPlant();
    await call('patch_board', { patch: retitle('Works'), reason: 'call it Works' });
    await call('edit_text', { edits: [{ pointer: '/parts/note/title', old: '3', new: '4' }] });
    expect(await call('revert_board', { to: 1 })).toMatchObject({
      revision: 4,
      changes: [{ path: '/parts/name', change: 'changed', members: ['title'] }, { path: '/parts/note', change: 'changed', members: ['title'] }],
    });
    expect((await store.getBoard('board')).document).toEqual(plant());
    await call('revert_board', { to: 3 });
    expect((await store.getBoard('board')).document.parts['name']).toMatchObject({ title: 'Works' });
  });

  it('says what changed and why, newest first, and as one list since a revision', async () => {
    const { call } = openPlant();
    await call('patch_board', { patch: retitle('Works'), reason: 'call it Works' });
    await call('patch_board', { patch: retitle('Plant') });
    const { revisions } = await call('board_history');
    expect(revisions.map((r: { revision: number; reason?: string }) => [r.revision, r.reason])).toEqual([[3, undefined], [2, 'call it Works'], [1, undefined]]);
    expect(revisions[1].changes).toEqual([{ path: '/parts/name', change: 'changed', members: ['title'] }]);
    expect(revisions[0]).not.toHaveProperty('document');
    expect(await call('board_history', { since: 1 })).toEqual({ revision: 3, since: 1, changes: [] });
  });

  it('refuses a revision it does not hold, one the board is already at, and a board changed since', async () => {
    const { call } = openPlant();
    expect((await call('revert_board', { to: 9 })).refused).toContain('revision 9 is not held — those that are: 1');
    expect((await call('revert_board', { to: 1 })).refused).toContain('already as it was at revision 1');
    await call('patch_board', { patch: retitle('Works') });
    expect((await call('revert_board', { to: 1, revision: 1 })).refused).toContain('BOARD_CHANGED');
  });

  it('goes back past the start of a conversation with the revisions the host kept', async () => {
    const kept: BoardRevision[] = [];
    const save = async (_: Board, revision: BoardRevision) => void kept.push(structuredClone(revision));
    const first = openPlant({ save });
    await first.call('patch_board', { patch: retitle('Works'), reason: 'call it Works' });
    await first.call('patch_board', { patch: retitle('Mill') });
    expect(kept.map(({ revision, reason }) => [revision, reason])).toEqual([[2, 'call it Works'], [3, undefined]]);

    const later = new DocumentBoardStore(kept.at(-1)!.document, { revision: 3, revisions: kept });
    expect((await later.revisions('board')).map(r => r.revision)).toEqual([2, 3]);
    const revert = boardTools(later, { history: true }).find(t => t.name === 'revert_board')!;
    await revert.run({ to: 2 } as never);
    expect((await later.getBoard('board')).document.parts['name']).toMatchObject({ title: 'Works' });
  });

  it('holds no revision of a change the host could not keep, and only the last ones', async () => {
    let fail = true;
    const { store, call } = openPlant({ save: async () => { if (fail) throw new Error('database is down'); } });
    await call('patch_board', { patch: retitle('Works') });
    expect(await store.revisions('board')).toHaveLength(1);
    fail = false;
    for (let i = 0; i < REVISION_LIMIT + 5; i++) await store.patchDocument('board', retitle(`Plant ${i}`));
    const held = await store.revisions('board');
    expect(held).toHaveLength(REVISION_LIMIT);
    expect(held.at(-1)!.revision).toBe(REVISION_LIMIT + 6);
  });

  it('is offered only when asked for, by a store that holds revisions, and so is the reason for a change', () => {
    const { store } = openPlant();
    const unasked = boardTools(store);
    expect(unasked.map(t => t.name)).not.toContain('board_history');
    expect(unasked.find(t => t.name === 'patch_board')!.inputSchema.safeParse({ patch: retitle('Works'), reason: 'x' }).success).toBe(false);
    const bare = boardTools({ soleBoard: 'board', getBoard: id => store.getBoard(id), putDocument: (...args) => store.putDocument(...args), patchDocument: (...args) => store.patchDocument(...args) }, { history: true });
    expect(bare.map(t => t.name)).not.toContain('revert_board');
    expect(bare.find(t => t.name === 'patch_board')!.inputSchema.safeParse({ patch: retitle('Works'), reason: 'x' }).success).toBe(false);
  });
});
