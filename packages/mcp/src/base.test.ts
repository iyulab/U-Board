import { describe, expect, it } from 'vitest';
import type { Board, BoardBase } from '@iyulab/u-board/domain';
import { DocumentBoardStore } from './document-board.js';
import { boardTools } from './tools-entry.js';

const base: BoardBase = {
  statuses: { alarm: { tone: 'alarm', label: 'Alarm' } },
  elements: { chip: { template: '<b>{{v}}</b>', style: 'b{color:red}', props: { v: 'number' } } },
  data: { view: { from: 'plant', path: '/views/1', list: '/rows', key: 'id', fields: { state: {} } } },
  open: ['/data/view/path'],
};
const old = { statuses: { alarm: { tone: 'warn' } }, parts: { t: { as: 'label', title: 'Plant' } }, layout: { kind: 'grid', items: ['t'] } } as Board;

function opened(document: Board = old) {
  const kept: Board[] = [];
  const store = new DocumentBoardStore(document, { base, save: async saved => void kept.push(saved) });
  const tools = boardTools(store, { history: true, bundle: true });
  const call = async (name: string, args: object = {}) => {
    const answer = await tools.find(tool => tool.name === name)!.run(args as never);
    const text = answer.content.map(c => ('text' in c ? c.text : '')).join('');
    return { failed: answer.isError === true, text, value: answer.isError ? undefined : JSON.parse(text) };
  };
  return { store, kept, call };
}

describe('a board opened over what its app gives', () => {
  it('has what the app gives now, and is saved with a copy', async () => {
    const { store, kept, call } = opened();
    expect((await store.getBoard('board')).document.statuses).toEqual(base.statuses);
    expect((await call('patch_board', { patch: [{ op: 'replace', path: '/parts/t/title', value: 'Line' }] })).value).toMatchObject({ revision: 2, advice: [] });
    expect(kept[0]).toMatchObject({ statuses: base.statuses, elements: base.elements, parts: { t: { title: 'Line' } } });
  });

  it('is read with the app’s names said and its elements without their markup, which their own pointer still gives', async () => {
    const { call } = opened();
    const { value: { app, document } } = await call('get_board');
    expect(app).toMatchObject({ names: ['/statuses/alarm', '/elements/chip', '/data/view'], open: ['/data/view/path'] });
    expect(document.elements).toEqual({ chip: { props: { v: 'number' } } });
    expect((await call('get_board', { pointer: '/elements/chip/template' })).value.value).toBe('<b>{{v}}</b>');
  });

  it('refuses a change to what is the app’s — another value, taken away, its section written over — but at a place it leaves open', async () => {
    const { store, call } = opened();
    for (const [patch, path] of [
      [{ op: 'replace', path: '/statuses/alarm/tone', value: 'ok' }, '/statuses/alarm'],
      [{ op: 'remove', path: '/elements/chip' }, '/elements/chip'],
      [{ op: 'add', path: '/elements', value: { mine: { template: '<i></i>' } } }, '/elements/chip'],
      [{ op: 'replace', path: '/data/view/key', value: 'name' }, '/data/view'],
    ] as const) {
      const checked = (await call('validate', { patch: [patch] })).value;
      expect(checked).toMatchObject({ valid: false, issues: [{ path }] });
      const refused = await call('patch_board', { patch: [patch] });
      expect(refused.failed).toBe(true);
      expect(refused.text).toContain("this is the app's");
    }
    expect((await store.getBoard('board')).revision).toBe(1);
    const said = await call('patch_board', { patch: [{ op: 'replace', path: '/data/view/path', value: '/views/9' }, { op: 'add', path: '/statuses/mine', value: { tone: 'info' } }] });
    expect(said.failed).toBe(false);
    expect((await store.getBoard('board')).document).toMatchObject({ data: { view: { path: '/views/9' } }, statuses: { mine: { tone: 'info' } } });
  });

  it('keeps the app’s where a whole board is written over it, and says so', async () => {
    const { store } = opened();
    const { advice } = await store.putDocument('board', { ...old, parts: {}, layout: { kind: 'grid', items: [] } });
    expect(advice).toEqual([{ path: '/statuses/alarm', message: expect.stringContaining('kept as the app has it') }]);
    expect((await store.getBoard('board')).document.statuses).toEqual(base.statuses);
  });

  it('goes back on what the board said, not on what the app gives', async () => {
    const past = { revision: 1, savedAt: '2026-01-01T00:00:00Z', document: { ...old, parts: { t: { as: 'label', title: 'First' } } } as Board };
    const store = new DocumentBoardStore(old, { base, revision: 2, revisions: [past] });
    const revert = boardTools(store, { history: true }).find(tool => tool.name === 'revert_board')!;
    const answer = await revert.run({ to: 1 } as never);
    const said = JSON.parse(answer.content.map(c => ('text' in c ? c.text : '')).join(''));
    expect(said).toMatchObject({ revision: 3, advice: [] });
    expect(JSON.stringify(said.changes)).not.toContain('/statuses');
    expect((await store.getBoard('board')).document).toMatchObject({ statuses: base.statuses, parts: { t: { title: 'First' } } });
  });
});
