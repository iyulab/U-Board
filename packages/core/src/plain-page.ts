// The demo page of `<u-board-view>`: no React here, and the element as the package ships it — the built file, by the package's own name.
import '@iyulab/u-board/element';
import type { Board } from './board/types.js';
import { FixtureAdapter } from './fixture-adapter.js';

const board: Board = {
  board: { title: 'Plant' },
  variables: { line: { options: ['L1', 'L2'], default: 'L1' } },
  statuses: { trip: { tone: 'alarm', label: 'Tripped' }, high: { tone: 'warn', label: 'High' }, run: { tone: 'ok', label: 'Running' } },
  data: {
    assets: {
      from: 'fixture', path: '/assets', list: '/assets', key: 'id',
      fields: { x: { at: '/x' }, y: { at: '/y' }, status: { at: '/status', state: { trip: 'trip', high: 'high', run: 'run' } } },
    },
  },
  parts: {
    line: { as: 'label', title: 'Line {{$line}}' },
    asset: { as: 'marker', each: 'assets', title: '{{key}}', show: 'status', labelAt: 'auto' },
  },
  layout: { kind: 'canvas', size: [1000, 480], place: { line: [20, 10, 200, 24], asset: { at: ['x', 'y'], frame: [0, 0, 1000, 480], size: [20, 20] } } },
  triggers: [{ on: { event: 'click', part: 'asset' }, do: [{ action: 'emit', name: 'asset' }] }],
};

const view = document.querySelector('u-board-view')!;
const heard = document.querySelector('#heard')!;
view.addEventListener('u-board-trigger', event => { heard.textContent = `${event.detail.name} ${event.detail.node} of ${event.detail.board}`; });
let drawn = 0;
view.addEventListener('u-board-state', () => { view.dataset.drawn = String(++drawn); });
view.adapters = [new FixtureAdapter()];
view.board = board;
document.querySelector('#line-2')!.addEventListener('click', () => { view.variables = { line: 'L2' }; });
// Into a shadow root: where the element stands in a page whose own parts are web components.
const inner = document.querySelector('#two')!.attachShadow({ mode: 'open' });
document.querySelector('#move')!.addEventListener('click', () => inner.append(view));
document.querySelector('#take-out')!.addEventListener('click', () => view.remove());
