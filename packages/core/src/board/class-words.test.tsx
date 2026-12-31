import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ElementView } from '../renderer/element-view.js';
import { classAdvice } from './class-advice.js';
import { toViewDocument } from './picture.js';
import type { Board } from './types.js';
import { validateBoard } from './validate.js';

const none = { keysOf: () => [], rowsOf: () => [] };

const board = (over: { template?: string; bind?: Record<string, string>; part?: object; fields?: object; looks?: Record<string, string> } = {}): Board => ({
  board: { skin: { looks: over.looks ?? { figure: 'font-mono text-3xl text-tone' } } },
  statuses: { held: { tone: 'idle', emphasis: 'strike' }, down: { tone: 'alarm' } },
  elements: { tile: { template: over.template ?? '<b class="figure">{{value}}</b>', props: { value: 'number', rows: 'list' } } },
  data: { pump: { from: 'src', path: '/pump', fields: (over.fields ?? { value: {}, mode: { state: 'raw' } }) as never } },
  parts: { tile: { as: 'element', element: 'tile', of: 'pump', bind: over.bind ?? { value: 'value' }, ...over.part } },
  layout: { kind: 'canvas', size: [400, 300], place: { tile: [0, 0, 200, 100] } },
});

const elementOf = (b: Board) => {
  const doc = toViewDocument(b, none);
  if (doc.kind !== 'canvas') throw new Error('a canvas');
  return { definition: doc.elements!.tile!, bindings: doc.nodes[0]!.widget.bindings! };
};

describe('the status an element is drawn in', () => {
  it('is read from the only field with a state, though the template shows no such field', () => {
    const { definition, bindings } = elementOf(board());
    expect(bindings['status-name']).toMatchObject({ map: { values: { held: 'held', down: 'down' } } });
    expect(definition.statuses).toMatchObject({ held: { tone: 'idle', emphasis: 'strike' }, warn: { tone: 'warn' } });
  });

  it('is read only where the element is drawn by it', () => {
    const { definition, bindings } = elementOf(board({ template: '<b class="p-2">{{value}}</b>', looks: {} }));
    expect(bindings['status-name']).toBeUndefined();
    expect(definition.statuses).toBeUndefined();
  });

  it('is asked for where two could say it', () => {
    const fields = { value: { state: ['held', 5, 'down'] }, flow: { state: 'raw' } };
    const bind = { value: 'value', rows: 'flow' };
    const refused = validateBoard(board({ fields, bind })).filter(f => !f.hint);
    expect(refused).toMatchObject([{ at: '/parts/tile/state' }]);
    expect(refused[0]!.message).toContain('"state": "value"');
    expect(validateBoard(board({ fields, bind, part: { state: 'flow' } })).filter(f => !f.hint)).toEqual([]);
  });

  it('is an item’s own inside a list whose items have one', async () => {
    const rows = board({
      template: '<ul class="flex">{{#rows}}<li class="text-tone">{{k}}</li><li class="{{#k}}p-1{{/k}}">x</li>{{/rows}}</ul><p class="text-tone">{{value}}</p>',
      fields: { value: {}, mode: { state: 'raw' }, list: { items: { k: {}, s: { state: 'raw' } } } }, bind: { value: 'value', rows: 'list' },
    });
    expect(validateBoard(rows).filter(f => !f.hint)).toEqual([]);
    const { definition, bindings } = elementOf(rows);
    expect(bindings.rows!.itemFields!['status-name']).toMatchObject({ from: 's' });
    const { container } = render(<ElementView definition={definition} name="tile" props={{ 'status-name': 'ok', value: 1, rows: [{ k: 'a', 'status-name': 'down' }, { k: 'b', 'status-name': 'held' }] }} />);
    const root = container.querySelector('[data-element]')!.shadowRoot!;
    await waitFor(() => expect((container.querySelector('[data-element]') as HTMLElement).style.visibility).toBe(''));
    expect([...root.querySelectorAll('li')].map(li => li.getAttribute('data-ub-status'))).toEqual(['down', 'down', 'held', 'held']);
    expect(root.querySelector('ul')!.getAttribute('data-ub-status')).toBe('ok');
    expect(root.querySelector('p')!.getAttribute('data-ub-status')).toBe('ok');
    expect(root.innerHTML).not.toContain('<!--');
  });
});

describe('looks and class words are checked', () => {
  it('a look is words, is not CSS, loads nothing and does not name itself', () => {
    const at = (looks: Record<string, string>) => validateBoard(board({ looks })).filter(f => !f.hint).map(f => f.at);
    expect(at({ label: 'text-xs text-muted' })).toEqual([]);
    expect(at({ label: 'color:red;' })).toEqual(['/board/skin/looks/label']);
    expect(at({ label: 'p-1 label' })).toEqual(['/board/skin/looks/label']);
    expect(at({ label: 'bg-[url(https://elsewhere.example/a.png)]' })).toEqual(['/board/skin/looks/label']);
  });

  it('a colour put together from a value is refused with the word to use', () => {
    const [refused] = validateBoard(board({ template: '<b class="bg-{{value}}">1</b>' })).filter(f => !f.hint);
    expect(refused!.message).toContain('"tone"');
  });

  it('advises on a word that draws nothing, and on words written again and again', async () => {
    const same = '<b class="p-1 flex gap-2 text-muted">1</b>';
    const advice = await classAdvice(board({ template: `<b class="figure text-slate-400">{{value}}</b>${same}${same}${same}` }));
    expect(advice).toHaveLength(2);
    expect(advice[0]!.message).toContain('"text-slate-400" draws nothing');
    expect(advice[1]!.message).toContain('in 3 places');
    // an element whose classes are all its own is not spoken of
    expect(await classAdvice(board({ template: '<b class="hook">{{value}}</b>', looks: {} }))).toEqual([]);
  });
});
