import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom/vitest';
import type { Adapter } from '../adapter';
import type { Board } from '../board/types';
import { isHttpRef, readHttpRef } from '../http-ref';
import { BoardView } from './BoardView';

const board: Board = {
  data: { pumps: { from: 'plant', path: '/plant/pumps', list: '/value', key: 'id' } },
  parts: { pump: { as: 'stat', each: 'pumps', show: 'flow' } },
  layout: { kind: 'grid', items: ['pump'] },
};

const plant: Adapter = { id: 'plant', resolve: async () => ({ value: [{ id: 'P1', flow: 41.5 }, { id: 'P2', flow: 0 }], quality: 'live' }) };

describe('BoardView', () => {
  it('draws a board in the second version with the host’s own adapters — a part per item the list has', async () => {
    render(<BoardView board={board} adapters={[plant]} ariaLabel="Pumps" />);
    const region = await screen.findByRole('region', { name: 'Pumps' });
    await waitFor(() => expect([...region.querySelectorAll<HTMLElement>('[data-item-id]')].map(item => item.dataset.itemId)).toEqual(['pump/P1', 'pump/P2']));
  });

  it('draws what the app gives over what the board was saved with, and draws again when that changes', async () => {
    const saved: Board = { elements: { sign: { template: '<b>Old</b>' } }, parts: { s: { as: 'element', element: 'sign' } }, layout: { kind: 'grid', items: ['s'] } };
    const words = () => document.querySelector('[data-item-id="s"] [data-element], [data-item-id="s"]')?.innerHTML ?? '';
    const shown = () => [...document.querySelectorAll('[data-item-id="s"] *')].map(e => e.shadowRoot?.textContent ?? '').join('');
    const { rerender } = render(<BoardView board={saved} base={{ elements: { sign: { template: '<b>New</b>' } } }} adapters={[plant]} />);
    await waitFor(() => expect(shown() + words()).toContain('New'));
    rerender(<BoardView board={saved} base={{ elements: { sign: { template: '<b>Newer</b>' } } }} adapters={[plant]} />);
    await waitFor(() => expect(shown() + words()).toContain('Newer'));
    expect(shown() + words()).not.toContain('Old');
  });

  it('asks soon again for a list whose source is still being read, on a board that does not poll', async () => {
    let asked = 0;
    const source: Adapter = { id: 'plant', resolve: async ref => (asked++ === 0 ? { value: undefined, quality: 'disconnected', reason: 'pending' } : plant.resolve(ref)) };
    render(<BoardView board={board} adapters={[source]} ariaLabel="Pumps" />);
    await waitFor(() => expect(document.querySelector('[data-unread]')).not.toBeNull());
    await waitFor(() => expect(document.querySelectorAll('[data-item-id^="pump/"]').length).toBe(2), { timeout: 6000 });
    expect(document.querySelector('[data-unread]')).toBeNull();
  }, 10_000);

  it('says when the list a part is made per item of gives no answer, and draws the items once the source answers', async () => {
    let up = false;
    const source: Adapter = {
      id: 'plant',
      resolve: async ref => (up ? plant.resolve(ref) : { value: undefined, quality: 'disconnected', reason: 'transport' }),
    };
    render(<BoardView board={board} adapters={[source]} pollIntervalMs={30} ariaLabel="Pumps" />);
    const region = await screen.findByRole('region', { name: 'Pumps' });
    expect(await screen.findByText('No reply from source', { selector: '[data-unread]' })).toBeTruthy();
    up = true;
    await waitFor(() => expect(document.querySelector('[data-unread]')).toBeNull());
    expect(region.isConnected).toBe(true);
    await waitFor(() => expect(document.querySelectorAll('[data-item-id], [data-node-id]').length).toBeGreaterThan(1));
  });

  describe('a list that changes while the board is open', () => {
    const drawnItems = () => [...document.querySelectorAll<HTMLElement>('[data-item-id^="pump/"]')].map(item => item.dataset.itemId);
    const listing = (answer: () => string[] | undefined): Adapter => ({
      id: 'plant',
      resolve: async () => { const ids = answer(); return ids ? { value: ids.map(id => ({ id, flow: 1 })), quality: 'live' } : { value: undefined, quality: 'disconnected', reason: 'transport' }; },
    });

    it('draws an item that comes and takes away one that goes, on a board that polls', async () => {
      let ids = ['A', 'B'];
      const adapters = [listing(() => ids)];
      render(<BoardView board={board} adapters={adapters} pollIntervalMs={30} ariaLabel="Pumps" />);
      await waitFor(() => expect(drawnItems()).toEqual(['pump/A', 'pump/B']));
      const kept = document.querySelector('[data-item-id="pump/B"]');
      ids = ['B', 'C', 'D'];
      await waitFor(() => expect(drawnItems()).toEqual(['pump/B', 'pump/C', 'pump/D']));
      expect(document.querySelector('[data-item-id="pump/B"]')).toBe(kept);
      ids = [];
      await waitFor(() => expect(drawnItems()).toEqual([]));
    });

    it('keeps the items while the source does not answer, and follows it once it does', async () => {
      let ids: string[] | undefined = ['A', 'B'];
      let refused = 0;
      const adapters = [listing(() => { if (!ids) refused += 1; return ids; })];
      render(<BoardView board={board} adapters={adapters} pollIntervalMs={30} ariaLabel="Pumps" />);
      await waitFor(() => expect(drawnItems()).toEqual(['pump/A', 'pump/B']));
      ids = undefined;
      await waitFor(() => expect(refused).toBeGreaterThan(6));
      expect(drawnItems()).toEqual(['pump/A', 'pump/B']);
      expect(document.querySelector('[data-unread]')).toBeNull();
      ids = ['A'];
      await waitFor(() => expect(drawnItems()).toEqual(['pump/A']));
    });

    it('is not drawn again while the list has the same items, whatever their values', async () => {
      let flow = 0;
      const source: Adapter = { id: 'plant', resolve: async () => ({ value: [{ id: 'A', flow: (flow += 1) }], quality: 'live' }) };
      const adapters = [source];
      let reads = 0;
      const counted: Adapter = { id: 'other', resolve: async () => ({ value: (reads += 1), quality: 'live' }) };
      const both: Board = { ...board, data: { ...board.data, once: { from: 'other', path: '/x' } }, parts: { ...board.parts, once: { as: 'stat', of: 'once', show: 'v' } }, layout: { kind: 'grid', items: ['pump', 'once'] } };
      const all = [...adapters, counted];
      render(<BoardView board={both} adapters={all} pollIntervalMs={100} ariaLabel="Pumps" />);
      await waitFor(() => expect(drawnItems()).toEqual(['pump/A']));
      reads = 0;
      await new Promise(resolve => setTimeout(resolve, 450));
      // One read a poll: a picture made anew would have read every part once more.
      expect(reads).toBeLessThanOrEqual(5);
    });
  });

  it('reads again when the host passes other adapters, and not when it passes the same ones — the way a host carries a value it chose to the source', async () => {
    let reads = 0;
    // An adapter bound to what the host chose (a point in time, say): another choice is another adapter.
    const asOf = (answer: string): Adapter => ({ id: 'plant', resolve: async () => { reads += 1; return { value: [{ id: answer, flow: 1 }], quality: 'live' }; } });
    const items = (region: HTMLElement) => [...region.querySelectorAll<HTMLElement>('[data-item-id]')].map(item => item.dataset.itemId);
    const first = [asOf('T1')];
    const { rerender } = render(<BoardView board={board} adapters={first} ariaLabel="Pumps" />);
    const region = await screen.findByRole('region', { name: 'Pumps' });
    await waitFor(() => expect(items(region)).toEqual(['pump/T1']));
    const settled = reads;
    rerender(<BoardView board={board} adapters={first} ariaLabel="Pumps" />);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(reads).toBe(settled);
    rerender(<BoardView board={board} adapters={[asOf('T2')]} ariaLabel="Pumps" />);
    await waitFor(() => expect(items(region)).toEqual(['pump/T2']));
    expect(reads).toBeGreaterThan(settled);
  });

  describe('while its sources are read', () => {
    const waiting = () => [...document.querySelectorAll<HTMLElement>('[data-item-id]')].filter(i => i.querySelector('[data-waiting]')).map(i => i.dataset.itemId);
    const shown = () => [...document.querySelectorAll<HTMLElement>('[data-item-id]')].filter(i => !i.querySelector('[data-waiting]')).map(i => i.dataset.itemId);
    const two: Board = {
      data: { quick: { from: 'quick', path: '/a' }, slow: { from: 'slow', path: '/b' } },
      parts: { a: { as: 'stat', of: 'quick', show: 'v' }, b: { as: 'stat', of: 'slow', show: 'v' }, note: { as: 'label', text: 'Line 3' } },
      layout: { kind: 'grid', items: ['a', 'b', 'note'] },
    };
    const quick: Adapter = { id: 'quick', resolve: async () => ({ value: 1, quality: 'live' }) };

    it('shows a list that has not answered as one part waiting in its place, and tells a screen reader', async () => {
      const never: Adapter = { id: 'plant', resolve: () => new Promise(() => {}) };
      render(<BoardView board={board} adapters={[never]} ariaLabel="Pumps" />);
      await screen.findByRole('region', { name: 'Pumps' });
      expect(waiting()).toHaveLength(1);
      expect(document.querySelector('.ub-viewer__surface')).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByText('Resolving…')).toHaveAttribute('role', 'status');
    });

    it('fills the parts that do not read the list, while it is awaited', async () => {
      const never: Adapter = { id: 'plant', resolve: () => new Promise(() => {}) };
      const both: Board = { ...board, data: { ...board.data, quick: two.data!.quick! }, parts: { ...board.parts, a: two.parts.a! }, layout: { kind: 'grid', items: ['a', 'pump'] } };
      const adapters = [never, quick];
      render(<BoardView board={both} adapters={adapters} ariaLabel="Both" />);
      await screen.findByRole('region', { name: 'Both' });
      await waitFor(() => expect(shown()).toEqual(['a']));
      expect(waiting()).toHaveLength(1);
    });

    it('fills each part as its own source answers, and reports the board’s state only once all have', async () => {
      let answer = () => {};
      const slow: Adapter = { id: 'slow', resolve: () => new Promise(resolve => { answer = () => resolve({ value: 2, quality: 'live' }); }) };
      const adapters = [quick, slow];
      let states = 0;
      render(<BoardView board={two} adapters={adapters} ariaLabel="Two" onBoardState={() => (states += 1)} />);
      await screen.findByRole('region', { name: 'Two' });
      await waitFor(() => expect(waiting()).toEqual(['b']));
      expect(shown()).toEqual(['a', 'note']);
      expect(states).toBe(0);
      answer();
      await waitFor(() => expect(waiting()).toEqual([]));
      expect(document.querySelector('.ub-viewer__surface')).not.toHaveAttribute('aria-busy');
      expect(states).toBeGreaterThan(0);
    });

    it('keeps the board on screen until the one that replaces it is drawn', async () => {
      let up = true;
      const source: Adapter = { id: 'plant', resolve: ref => (up ? plant.resolve(ref) : new Promise(() => {})) };
      const adapters = [source];
      const { rerender } = render(<BoardView board={board} adapters={adapters} ariaLabel="Pumps" />);
      await screen.findByRole('region', { name: 'Pumps' });
      await waitFor(() => expect(shown()).toEqual(['pump/P1', 'pump/P2']));
      up = false;
      rerender(<BoardView board={{ ...board }} adapters={adapters} ariaLabel="Pumps" />);
      await new Promise(resolve => setTimeout(resolve, 300));
      expect(shown()).toEqual(['pump/P1', 'pump/P2']);
      up = true;
      rerender(<BoardView board={{ ...board, layout: { kind: 'grid', items: [{ id: 'pump', span: 6 }] } }} adapters={adapters} ariaLabel="Pumps" />);
      await waitFor(() => expect(document.querySelector<HTMLElement>('[data-item-id="pump/P1"]')!.style.getPropertyValue('--_ub-span')).toBe('6'));
    });
  });

  describe('variables', () => {
    const lines: Board = {
      variables: { line: { options: ['L1', 'L2'], default: 'L1' }, day: { kind: 'date', default: '2026-11-01' } },
      data: { pumps: { from: 'plant', path: '/plant/pumps', list: '/value', key: 'id', where: { line: { variable: 'line' }, day: { variable: 'day' } } } },
      parts: { pump: { as: 'stat', each: 'pumps', show: 'flow' } },
      layout: { kind: 'grid', items: ['pump'] },
    };
    const rows = [
      { id: 'A', line: 'L1', day: '2026-11-01', flow: 1 },
      { id: 'B', line: 'L2', day: '2026-11-01', flow: 2 },
      { id: 'C', line: 'L2', day: '2026-11-02', flow: 3 },
    ];
    // A source that answers every row, read the way a connector reads: the board's `where` is what picks.
    const answering = (onRead?: () => void): Adapter => ({
      id: 'plant',
      resolve: async ref => {
        onRead?.();
        const reading = isHttpRef(ref) ? readHttpRef({ value: rows }, ref, Date.now()) : undefined;
        return reading?.ok ? { value: reading.value, quality: 'live' } : { value: undefined, quality: 'disconnected' };
      },
    });
    const source = answering();
    const items = (region: HTMLElement) => [...region.querySelectorAll<HTMLElement>('[data-item-id]')].map(item => item.dataset.itemId);

    it('draws a value a click on the board chose, marks the part, tells the host, and yields when the host gives another', async () => {
      const choosing: Board = {
        ...lines,
        parts: { ...lines.parts, l1: { as: 'label', text: 'one' }, l2: { as: 'label', text: 'two' } },
        layout: { kind: 'grid', items: ['l1', 'l2', 'pump'] },
        triggers: ['L1', 'L2'].map((value, i) => ({ on: { event: 'click', part: `l${i + 1}` }, do: [{ action: 'set-variable', variable: 'line', value }] })),
      };
      const told: unknown[] = [];
      const view = (variables: Record<string, string>) => <BoardView board={choosing} adapters={[source]} variables={variables} onVariable={c => told.push(c)} ariaLabel="Lines" />;
      const { rerender } = render(view({ day: '2026-11-01' }));
      const region = await screen.findByRole('region', { name: 'Lines' });
      const pressed = () => screen.getAllByRole('button').map(b => b.getAttribute('aria-pressed'));
      await waitFor(() => expect(items(region)).toEqual(['l1', 'l2', 'pump/A']));
      expect(pressed()).toEqual(['true', 'false']);
      fireEvent.click(screen.getAllByRole('button')[1]!);
      await waitFor(() => expect(items(region)).toEqual(['l1', 'l2', 'pump/B']));
      await waitFor(() => expect(pressed()).toEqual(['false', 'true']));
      expect(told).toEqual([{ variable: 'line', value: 'L2' }]);
      // Another variable the host changes leaves the choice; the chosen one, given another value, takes the host's.
      rerender(view({ day: '2026-11-02' }));
      await waitFor(() => expect(items(region)).toEqual(['l1', 'l2', 'pump/C']));
      rerender(view({ day: '2026-11-01', line: 'L1' }));
      await waitFor(() => expect(items(region)).toEqual(['l1', 'l2', 'pump/A']));
    });

    it('draws the board at its defaults until a host gives values', async () => {
      render(<BoardView board={lines} adapters={[source]} ariaLabel="Lines" />);
      const region = await screen.findByRole('region', { name: 'Lines' });
      await waitFor(() => expect(items(region)).toEqual(['pump/A']));
    });

    it('draws the board for the values the host gives, and again when they change', async () => {
      const { rerender } = render(<BoardView board={lines} adapters={[source]} variables={{ line: 'L2' }} ariaLabel="Lines" />);
      let region = await screen.findByRole('region', { name: 'Lines' });
      await waitFor(() => expect(items(region)).toEqual(['pump/B']));
      rerender(<BoardView board={lines} adapters={[source]} variables={{ line: 'L2', day: '2026-11-02' }} ariaLabel="Lines" />);
      region = await screen.findByRole('region', { name: 'Lines' });
      await waitFor(() => expect(items(region)).toEqual(['pump/C']));
    });

    it('reads a value that is not an option or not of its kind as the default', async () => {
      render(<BoardView board={lines} adapters={[source]} variables={{ line: 'L9', day: 'tomorrow' }} ariaLabel="Lines" />);
      const region = await screen.findByRole('region', { name: 'Lines' });
      await waitFor(() => expect(items(region)).toEqual(['pump/A']));
    });

    it('does not draw again for the same values in a new object', async () => {
      let reads = 0;
      const adapters = [answering(() => (reads += 1))];
      const { rerender } = render(<BoardView board={lines} adapters={adapters} variables={{ line: 'L2' }} ariaLabel="Lines" />);
      await screen.findByRole('region', { name: 'Lines' });
      await waitFor(() => expect(reads).toBeGreaterThan(0));
      await new Promise(r => setTimeout(r, 30));
      const before = reads;
      rerender(<BoardView board={lines} adapters={adapters} variables={{ line: 'L2' }} ariaLabel="Lines" />);
      await new Promise(r => setTimeout(r, 30));
      expect(reads).toBe(before);
    });
  });
});
