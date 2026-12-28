// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { validateBoard } from './validate.js';
import { BoardView } from '../viewer/BoardView.js';
import type { Board, ElementDefinition } from './types.js';

afterEach(cleanup);

const rows = [{ id: 'A 1', name: 'North' }, { id: 'B2', name: 'South' }];
const list: ElementDefinition = { template: '<ul>{{#rows}}<li data-ub-event="pick" data-ub-value="{{id}}">{{name}}</li>{{/rows}}</ul>', props: { rows: 'list' } };
const choose = { action: 'set-variable', variable: 'well', value: '{{event.value}}' };
const board = (over: { element?: unknown; do?: unknown[]; on?: unknown } = {}): Board => ({
  variables: { well: { options: { from: 'wells', key: 'id' }, default: 'first' } },
  data: {
    wells: { from: 'src', path: '/wells', list: '/value', key: 'id', fields: { name: {} } },
    whole: { from: 'src', path: '/wells', fields: { value: {} } },
  },
  elements: { card: over.element ?? list },
  parts: {
    card: { as: 'element', element: 'card', of: 'whole', bind: { rows: 'value' } },
    name: { as: 'label', title: 'now {{$well}}' },
  },
  layout: { kind: 'grid', items: ['card', 'name'] },
  triggers: [{ on: over.on ?? { event: 'element', part: 'card', name: 'pick' }, do: over.do ?? [choose] }],
} as unknown as Board);
const errors = (b: Board) => validateBoard(b).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
const adapter = { id: 'src', resolve: async () => ({ value: rows, quality: 'live' as const, observedAt: '2026-01-01T00:00:00Z' }) };
const regions = (container: HTMLElement) => [...container.querySelector('[data-element="card"]')!.shadowRoot!.querySelectorAll('li')];
const drawn = async (b: Board, props: Partial<Parameters<typeof BoardView>[0]> = {}) => {
  const view = render(<BoardView board={b} adapters={[adapter]} {...props} />);
  await waitFor(() => expect(regions(view.container)).toHaveLength(2));
  return view;
};

describe('a press on a region an element repeats', () => {
  it('is checked with the value of the region pressed', () => {
    expect(errors(board())).toEqual([]);
    expect(errors(board({ do: [{ action: 'open-link', url: '/wells/{{event.value}}' }, { action: 'go-to-board', board: 'b', variables: { w: '{{ event.value }}' } }] }))).toEqual([]);
    expect(errors(board({ do: [{ action: 'open-link', url: 'https://{{event.value}}/x' }] }))[0]).toMatch(/a link is an https:\/\/ address/);
    expect(errors(board({ element: { ...list, template: '<ul>{{#rows}}<li data-ub-event="pick">{{name}}</li>{{/rows}}</ul>' } }))[0]).toMatch(/data-ub-event="pick" data-ub-value="\{\{<field>\}\}"/);
    expect(errors(board({ on: { event: 'click', part: 'card' } }))[0]).toMatch(/"event": "element"/);
  });

  it('chooses nothing from a script element, whose events are its code’s', () => {
    const found = errors(board({ element: { script: 'ub.emit("pick")', props: { rows: 'list' } } })).join('\n');
    expect(found).toMatch(/a variable is set by a click on a part/);
    expect(found).toMatch(/a script element's event has none/);
  });

  it('sets the variable to the region’s value and marks the one chosen, without drawing the list again', async () => {
    const onVariable = vi.fn();
    const { container } = await drawn(board(), { onVariable });
    const [first, second] = regions(container);
    await waitFor(() => expect(first!.getAttribute('aria-pressed')).toBe('true'));
    expect(second!.getAttribute('aria-pressed')).toBe('false');
    expect(first!.hasAttribute('data-ub-chosen')).toBe(true);
    act(() => second!.focus());
    act(() => void fireEvent.keyDown(second!, { key: 'Enter' }));
    expect(onVariable).toHaveBeenLastCalledWith({ variable: 'well', value: 'B2' });
    await waitFor(() => expect(second!.getAttribute('aria-pressed')).toBe('true'));
    expect(first!.hasAttribute('data-ub-chosen')).toBe(false);
    expect(regions(container)).toEqual([first, second]);
  });

  it('hears every press, one right after another', async () => {
    const onVariable = vi.fn();
    const { container } = await drawn(board(), { onVariable });
    for (const i of [1, 0, 1]) act(() => void fireEvent.click(regions(container)[i]!));
    expect(onVariable.mock.calls.map(([c]) => c.value)).toEqual(['B2', 'A 1', 'B2']);
  });

  it('writes the value into a link as one component', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { container } = await drawn(board({ do: [{ action: 'open-link', url: 'https://a.example/w/{{event.value}}?p={{part}}' }] }));
    act(() => void fireEvent.click(regions(container)[0]!));
    expect(open.mock.calls[0]![0]).toBe('https://a.example/w/A%201?p=card');
    expect(regions(container)[0]!.hasAttribute('aria-pressed')).toBe(false);
    open.mockRestore();
  });

  it('says it is chosen as its role says it, and does nothing without a value', async () => {
    const onVariable = vi.fn();
    const { container } = await drawn(board({ element: { ...list, template: '<ul role="listbox">{{#rows}}<li role="option" data-ub-event="pick" data-ub-value="{{id}}">{{name}}</li>{{/rows}}</ul><p data-ub-event="pick">none</p>' } }), { onVariable });
    await waitFor(() => expect(regions(container)[0]!.getAttribute('aria-selected')).toBe('true'));
    expect(regions(container)[0]!.hasAttribute('aria-pressed')).toBe(false);
    act(() => void fireEvent.click(container.querySelector('[data-element="card"]')!.shadowRoot!.querySelector('p')!));
    expect(onVariable).not.toHaveBeenCalled();
  });
});
