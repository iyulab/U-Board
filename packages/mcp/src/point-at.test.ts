import { describe, expect, it } from 'vitest';
import { DocumentBoardStore } from './document-board.js';
import { snapshotAdapters } from './render-cli.js';
import { boardTools, type BoardPointing } from './tools.js';

const board = {
  data: { pumps: { from: 'plant', path: '/pumps', list: '/value', key: 'id' } },
  parts: { pump: { as: 'stat', each: 'pumps', show: 'flow' }, note: { as: 'label', title: 'Line 3' } },
  layout: { kind: 'grid', items: ['pump', 'note'] },
};
const adapter = snapshotAdapters({ plant: { '/pumps': { value: [{ id: 'P1', flow: 1 }, { id: 'P2', flow: 2 }] } } }, Date.now())[0]!;

function open() {
  const heard: (BoardPointing | null)[] = [];
  const store = new DocumentBoardStore(board as never, { sources: [{ adapter }] });
  const tool = boardTools(store, { onPoint: pointing => void heard.push(pointing) }).find(t => t.name === 'point_at')!;
  const point = async (input: object) => {
    const { content, isError } = await tool.run(input as never);
    return { isError: isError === true, said: JSON.parse((content[0] as { text: string }).text) };
  };
  return { heard, store, tool, point };
}

describe('point_at', () => {
  it('is offered only where the host shows it, as a tool that only reads', () => {
    expect(boardTools(new DocumentBoardStore(board as never)).map(t => t.name)).not.toContain('point_at');
    expect(open().tool.annotations).toMatchObject({ readOnlyHint: true });
  });

  it('hands the host the parts with their labels, and leaves the board as it was', async () => {
    const { heard, store, point } = open();
    const { said } = await point({ parts: [{ part: '/parts/pump~1P1', label: '1' }, { part: 'note' }] });
    expect(said.pointing).toEqual(['pump/P1', 'note']);
    expect(heard).toEqual([{ parts: [{ id: 'pump/P1', label: '1' }, { id: 'note' }] }]);
    expect((await store.getBoard('board')).revision).toBe(1);
  });

  it('takes a part for all it makes per item, and ends with no parts', async () => {
    const { heard, point } = open();
    await point({ parts: [{ part: 'pump' }], dim: false });
    await point({ parts: [] });
    expect(heard).toEqual([{ parts: [{ id: 'pump' }], dim: false }, null]);
  });

  it('says which parts there are when one is not drawn, and points at none', async () => {
    const { heard, point } = open();
    const { isError, said } = await point({ parts: [{ part: 'note' }, { part: 'pump/P9' }] });
    expect(isError).toBe(true);
    expect(said.error).toContain('pump/P1, pump/P2, note');
    expect(heard).toEqual([]);
  });
});
