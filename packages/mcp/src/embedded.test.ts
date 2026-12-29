import { describe, expect, it } from 'vitest';
import type { Board } from '@iyulab/u-board/domain';
import { DocumentBoardStore } from './document-board.js';
import { withFiles, withoutFiles } from './embedded.js';
import { boardTools } from './tools-entry.js';

const font = `data:font/woff2;base64,${'QUJD'.repeat(5000)}`;
const photo = `data:image/png;base64,${'UE5H'.repeat(5000)}`;
const drawing = `data:image/svg+xml,${'%3Cg/%3E'.repeat(400)}`;
const board = {
  board: { fonts: [{ family: 'Plant', src: font }] },
  elements: { tile: { template: '<b>1</b>', style: `b{background:url("${photo}");color:red}`, props: {} } },
  parts: { t: { as: 'element', element: 'tile' }, a: { as: 'label', title: 'A' } },
  layout: { kind: 'canvas', size: [800, 400], background: drawing, place: { t: [0, 0, 200, 100], a: [0, 200, 200, 100] } },
} as unknown as Board;

function tools(document = board, options = {}) {
  const store = new DocumentBoardStore(structuredClone(document));
  const all = boardTools(store, options);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await all.find(t => t.name === name)!.run(args as never);
    const text = (result.content[0] as { text: string }).text;
    return { isError: result.isError ?? false, text, value: JSON.parse(text) };
  };
  return { store, call, kept: async () => (await store.getBoard('board')).document as unknown as typeof board & Record<string, never> };
}

describe('files embedded in a board', () => {
  it('are left out of what is read, each with a mark, and given whole at their own pointer', async () => {
    const { call } = tools();
    const { value, text } = await call('get_board');
    expect(text.length).toBeLessThan(2500);
    expect(value.document.board.fonts[0].src).toMatch(/^\[\[left out: font\/woff2, 20023 characters #[0-9a-z]+-20023\]\]$/);
    expect(value.document.elements.tile.style).toMatch(/url\("\[\[left out: image\/png/);
    expect(value.document.layout.background).toMatch(/^\[\[left out: image\/svg\+xml/);
    expect(value.note).toContain('leave it as it is');
    expect((await call('get_board', { pointer: '/board/fonts/0/src' })).value).toMatchObject({ value: font });
    expect((await call('get_board', { pointer: '/parts' })).value).not.toHaveProperty('note');
  });

  it('are the files again when what was read is sent back', async () => {
    const { call, kept } = tools();
    const { document } = (await call('get_board')).value;
    const patch = [
      { op: 'replace', path: '/board', value: { ...document.board, title: 'Hall 3' } },
      { op: 'replace', path: '/elements/tile/style', value: document.elements.tile.style.replace('red', 'blue') },
      { op: 'replace', path: '/layout/background', value: document.layout.background },
    ];
    expect((await call('validate', { patch })).value).toMatchObject({ valid: true });
    expect((await call('validate', { document })).value).toMatchObject({ valid: true });
    expect((await call('patch_board', { revision: 1, patch })).value).toMatchObject({ revision: 2 });
    const now = JSON.stringify(await kept());
    expect(now).not.toContain('left out');
    expect(now).toBe(JSON.stringify({ ...board, board: { ...(board as unknown as { board: object }).board, title: 'Hall 3' } }).replace('color:red', 'color:blue'));
  });

  it('stay when text beside them is edited, or with files of a bundle', async () => {
    const { call, kept } = tools(board, { bundle: true });
    const { style } = (await call('get_board')).value.document.elements.tile;
    expect((await call('edit_text', { edits: [{ pointer: '/elements/tile/style', old: style, new: `${style} i{color:red}` }] })).value).toMatchObject({ revision: 2 });
    const bundle = (await call('get_bundle', { files: ['board.json', 'elements/tile.css'] })).value;
    expect(JSON.stringify(bundle).length).toBeLessThan(6000);
    expect((await call('put_bundle', { files: { 'board.json': bundle.contents['board.json'], 'elements/tile.css': bundle.contents['elements/tile.css'] } })).value).toMatchObject({ revision: 3 });
    const now = JSON.stringify(await kept());
    expect(now).not.toContain('left out');
    expect(now).toContain('i{color:red}');
  });

  it('are never replaced by a mark that stands for none of them: the change is refused and nothing is saved', async () => {
    const { call, store } = tools();
    const refused = await call('patch_board', { patch: [{ op: 'replace', path: '/board/fonts/0/src', value: '[[left out: font/woff2, 9 characters #zz-9]]' }] });
    expect(refused).toMatchObject({ isError: true, value: { error: expect.stringContaining('this board does not hold') } });
    expect((await store.getBoard('board')).revision).toBe(1);
  });

  it('are not spelt out in the words of a refusal either', async () => {
    const { call } = tools();
    const refused = await call('patch_board', { patch: [{ op: 'replace', path: '/elements/tile/style', value: `@font-face{font-family:x;src:url("${font}")}` }] });
    expect(refused).toMatchObject({ isError: true, value: { code: 'INVALID_DOCUMENT' } });
    expect(refused.text.length).toBeLessThan(2000);
  });

  it('leaves a small one, and a value without any, as they are', () => {
    const small = { icon: 'data:image/png;base64,QUJD', n: [1, null, true] };
    expect(withoutFiles(small)).toEqual({ value: small, leftOut: 0 });
    expect(withFiles(undefined, undefined)).toBeUndefined();
  });
});

describe('small stumbles of a writer', () => {
  it('says that a path starts at the board when it was written from the answer of get_board', async () => {
    const { call } = tools();
    for (const [name, args] of [
      ['patch_board', { patch: [{ op: 'remove', path: '/document/parts/a' }] }],
      ['validate', { patch: [{ op: 'remove', path: '/document/parts/a' }] }],
      ['edit_text', { edits: [{ pointer: '/document/parts/a', old: 'A', new: 'B' }] }],
      ['get_board', { pointer: '/document/parts/a' }],
    ] as const) {
      expect(await call(name, args)).toMatchObject({ isError: true, value: { error: expect.stringContaining('write "/parts/a", without "/document"') } });
    }
  });

  it('tells a writer overtaken by its own change so, and the revision to send on — and nothing of the kind when another changed it', async () => {
    const { call, store } = tools();
    const title = (value: string) => ({ revision: 1, patch: [{ op: 'replace', path: '/parts/a/title', value }] });
    const [first, second] = await Promise.all([call('patch_board', title('B')), call('patch_board', title('C'))]);
    expect(first.value).toMatchObject({ revision: 2 });
    expect(second).toMatchObject({ isError: true, value: { code: 'BOARD_CHANGED', revision: 2, hint: expect.stringMatching(/your own change .* on revision 2/) } });
    await store.patchDocument('board', [{ op: 'replace', path: '/parts/a/title', value: 'D' }]);
    expect((await call('patch_board', { ...title('E'), revision: 2 })).value.hint).toContain('get_board again');
  });

  it('says layout advice once: what stood before a change is counted, and what the change brings is said', async () => {
    const over = structuredClone(board) as unknown as { layout: { place: Record<string, number[]> } };
    over.layout.place.a = [50, 50, 200, 100];
    const { call } = tools(over as unknown as Board);
    const same = (await call('patch_board', { patch: [{ op: 'replace', path: '/parts/a/title', value: 'B' }] })).value;
    expect(same).toMatchObject({ advice: [], standing: expect.stringMatching(/^1 piece of layout advice .* look says it$/) });
    const more = (await call('patch_board', { patch: [{ op: 'add', path: '/parts/c', value: { as: 'label', title: 'C' } }, { op: 'add', path: '/layout/place/c', value: [60, 60, 200, 100] }] })).value;
    expect(more.advice.length).toBeGreaterThan(0);
    expect(more.advice.every((a: { message: string }) => a.message.includes('"c"') || a.message.includes('/parts/c') || JSON.stringify(a).includes('/parts/c'))).toBe(true);
    expect(more.standing).toBeDefined();
  });
});
