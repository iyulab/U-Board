import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Adapter } from '../adapter.js';
import type { BoardInput } from '../board-input.js';
import type { BoardState } from '../board-state.js';
import { BoardView, type BoardViewProps } from './BoardView.js';
import type { BoardEvent, BoardTarget, VariableChoice } from './use-triggers.js';

/** What `<u-board-view>` takes as properties: those of `BoardView` that are not callbacks — the callbacks are its events. `ariaLabel` is the `aria-label`
 *  attribute every element has, and the size is the element's own. */
export type UBoardViewProperties = Partial<Pick<BoardViewProps, (typeof PROPERTIES)[number]>>;

/** What `<u-board-view>` tells its host, each as a `CustomEvent` whose `detail` is what the callback of `BoardView` is given. They do not bubble. */
export interface UBoardViewEventMap {
  /** One of the board's triggers emitted an event (`onTrigger`). */
  'u-board-trigger': CustomEvent<BoardEvent>;
  /** A trigger asks to show another board (`onNavigate`). */
  'u-board-navigate': CustomEvent<BoardTarget>;
  /** A click chose a value for one of the board's variables, already drawn (`onVariable`). */
  'u-board-variable': CustomEvent<VariableChoice>;
  /** A script element of the board raised an event with a value (`onInput`). */
  'u-board-input': CustomEvent<BoardInput>;
  /** New values were drawn: what each part shows (`onBoardState`). */
  'u-board-state': CustomEvent<BoardState>;
}

const PROPERTIES = [
  'board', 'base', 'adapters', 'variables', 'pollIntervalMs', 'labels', 'cullParts', 'summarizeParts', 'clock', 'attribution', 'elementOrigins', 'elementFrames',
  'boardId', 'pointAt', 'linkOrigins', 'contextMenu', 'zoomButtons',
] as const satisfies ReadonlyArray<keyof BoardViewProps>;

const NO_ADAPTERS: readonly Adapter[] = [];

class BoardElement extends HTMLElement {
  static observedAttributes = ['aria-label', 'board-id', 'poll-interval-ms'];

  #given: UBoardViewProperties = {};
  #root: Root | undefined;
  #asked = false;

  constructor() {
    super();
    // The size of a board is its container's, as `BoardView`'s is. A rule of the page on the element wins over these.
    this.attachShadow({ mode: 'open' }).innerHTML = '<style>:host{display:block;height:100%}:host([hidden]){display:none}</style><slot></slot>';
  }

  connectedCallback(): void {
    // Properties a page set before the element was defined are its own fields, which hide the accessors.
    for (const name of PROPERTIES) {
      if (!Object.hasOwn(this, name)) continue;
      const own = this as Record<string, unknown>;
      const value = own[name];
      delete own[name];
      own[name] = value;
    }
    this.#draw();
  }

  disconnectedCallback(): void {
    // An element that is moved leaves the page and comes back in the same task.
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.#root?.unmount();
      this.#root = undefined;
    });
  }

  attributeChangedCallback(name: string, _before: string | null, value: string | null): void {
    if (name === 'board-id') this.#set('boardId', value ?? undefined);
    else if (name === 'poll-interval-ms') this.#set('pollIntervalMs', Number(value) > 0 ? Number(value) : undefined);
    else this.#draw();
  }

  /** @internal */
  static properties(): void {
    for (const name of PROPERTIES) {
      Object.defineProperty(this.prototype, name, {
        configurable: true,
        enumerable: true,
        get(this: BoardElement) { return this.#given[name]; },
        set(this: BoardElement, value: never) { this.#set(name, value); },
      });
    }
  }

  #set<Name extends keyof UBoardViewProperties>(name: Name, value: UBoardViewProperties[Name]): void {
    if (Object.is(this.#given[name], value)) return;
    this.#given = { ...this.#given, [name]: value };
    this.#draw();
  }

  #tell<Name extends keyof UBoardViewEventMap>(name: Name, detail: UBoardViewEventMap[Name]['detail']): void {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }

  #heard = {
    onTrigger: (event: BoardEvent) => this.#tell('u-board-trigger', event),
    onNavigate: (target: BoardTarget) => this.#tell('u-board-navigate', target),
    onVariable: (choice: VariableChoice) => this.#tell('u-board-variable', choice),
    onInput: (input: BoardInput) => this.#tell('u-board-input', input),
    onBoardState: (state: BoardState) => this.#tell('u-board-state', state),
  };

  /** Draws once for all that is set in one task. */
  #draw(): void {
    if (this.#asked) return;
    this.#asked = true;
    queueMicrotask(() => {
      this.#asked = false;
      if (!this.isConnected) return;
      const { board, adapters = NO_ADAPTERS, ...rest } = this.#given;
      this.#root ??= createRoot(this);
      // A property set to nothing is one not given: the default of `BoardView` stands.
      const given = Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined));
      this.#root.render(board ? createElement(BoardView, { ...given, ...this.#heard, board, adapters, ariaLabel: this.getAttribute('aria-label') ?? undefined }) : null);
    });
  }
}
BoardElement.properties();

/**
 * A board drawn by a page that is not written in React: `BoardView` as a custom element. Set `board` and `adapters` as properties and give the
 * element a height; it draws in the page's own tree, so `styles.css` and a host's rules reach it. Properties set in one go are drawn once. Taken
 * out of the page it lets go of everything, and put back it opens anew; moved within the page it stays as it is.
 */
export type UBoardView = {
  addEventListener<Name extends keyof UBoardViewEventMap>(type: Name, listener: (this: UBoardView, event: UBoardViewEventMap[Name]) => unknown, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<Name extends keyof UBoardViewEventMap>(type: Name, listener: (this: UBoardView, event: UBoardViewEventMap[Name]) => unknown, options?: boolean | EventListenerOptions): void;
} & BoardElement & UBoardViewProperties;
// Its properties are defined from a list (`PROPERTIES`), which a class declaration cannot say.
export const UBoardView = BoardElement as unknown as { new (): UBoardView; prototype: UBoardView };
