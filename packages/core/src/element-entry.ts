// `<u-board-view>` — a board in a page that is not written in React: importing this entry defines the element, with React inside the file.
// A React application uses `BoardView` from `./viewer`, or it would load React twice.
import { UBoardView } from './viewer/board-element.js';

if (!customElements.get('u-board-view')) customElements.define('u-board-view', UBoardView);

declare global {
  interface HTMLElementTagNameMap {
    'u-board-view': UBoardView;
  }
}

export { UBoardView };
export type { UBoardViewEventMap, UBoardViewProperties } from './viewer/board-element.js';
// What a host hands it and hears from it, so that one import serves.
export type { Adapter, Attribution, ConnectionQuality, QualityReason, ResolvedBinding } from './adapter.js';
export type { Board } from './board/types.js';
export type { BoardBase } from './board/base.js';
export type { Pointing, PointedPart } from './renderer/pointing.js';
export type { BoardEvent, BoardTarget, VariableChoice } from './viewer/use-triggers.js';
export type { BoardInput } from './board-input.js';
export type { BoardState, PartState } from './board-state.js';
export { KO_LABELS } from './labels-ko.js';
export type { UBoardLabels } from './labels.js';
export { serverClock } from './server-clock.js';
export type { ServerClock } from './server-clock.js';
export { setMediaOrigins, getMediaOrigins } from '@iyulab/u-widgets';
