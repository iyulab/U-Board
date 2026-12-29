import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { firedBy, actionsForRow, clickableNow, rowsClickableNow, stateChanges, linkFor, dataLinkFor, triggersThatAct, FiringLimit, type ElementPress, type FiredEvent } from '../triggers.js';
import { EVENT_VALUE, placedIn, type TriggerAction, type ViewDocument } from '../view-document.js';
import type { ResolvedCanvasView, ResolvedViewDocument } from '../resolve-document.js';
import { sizedNodes } from '../node-size.js';
import { revealInCell } from '../renderer/reveal-in-cell.js';
import type { DocumentRect } from './document-extent.js';

/** An event a board hands its host (`emit`): the trigger's name, and the part and state it came from — never a value. */
export interface BoardEvent {
  name: string;
  node?: string;
  state?: string;
  board?: string;
}

/** The board a `go-to-board` asks for, with the values its variables take when the trigger gives any. A value may come from
 *  the data the board reads: a host hands it to `BoardView` as `variables`, or puts it in an address as one encoded component. */
export interface BoardTarget {
  board: string;
  variables?: Record<string, string>;
}

/** A value a person chose for one of the board's variables by clicking a part (`set-variable`). */
export interface VariableChoice {
  variable: string;
  value: string;
}

export interface TriggerHandlers {
  /** The board's id, for `{{board}}` in a link and for the events it hands the host. */
  boardId?: string;
  /** Called for an `emit` action. */
  onTrigger?: (event: BoardEvent) => void;
  /** Called for a `go-to-board` action. Without it, the action does nothing. */
  onNavigate?: (target: BoardTarget) => void;
  /** Called for a `set-variable` action. Without it, the action does nothing. */
  onVariable?: (choice: VariableChoice) => void;
  /** The origins an `open-link` may open besides this installation's own paths. Left out: any `https` origin for a link the board's
   *  author wrote, and none for one that came from the data. */
  linkOrigins?: readonly string[];
  /** Brings a part into view — a `focus` action. */
  focus?: (node: string) => void;
}

export interface Triggers {
  /** The parts a click (or the keyboard) does something on — drawn as buttons. */
  activatable: ReadonlySet<string>;
  /** The parts whose rows a click (or the keyboard) does something on — a table, a list. */
  rowActivatable: ReadonlySet<string>;
  /** A part was clicked or activated from the keyboard — or, with `row`, one row of it: the item it shows. */
  activate(node: string, row?: Readonly<Record<string, unknown>>): void;
  /** A part's element raised an event — with `press`, because a person pressed a region of it. */
  elementEvent(node: string, name: string, press?: ElementPress): void;
}

/**
 * Runs a board's triggers in a viewer: `open` once when the board is first drawn, `enter`/`leave` when a part's state
 * changes between two draws, `click` and element events as they come — each trigger fired by a state change or an
 * element event at most once a second (`FiringLimit`), so a flapping value or an element raising events in a loop
 * cannot drive its actions without end. A `click`, and a press on a region of an element, is not limited: it is one deliberate
 * input, and a person choosing one part after another is not a loop.
 * The actions it carries out only show, move and tell: a link in a new tab, a part brought into view, an event or a
 * request to navigate handed to the host, or a variable of the board given another value.
 */
export function useTriggers(doc: ViewDocument, resolved: ResolvedViewDocument | null, handlers: TriggerHandlers): Triggers {
  const latest = useRef({ doc, handlers });
  useLayoutEffect(() => {
    latest.current = { doc, handlers };
  });
  const states = useRef<Record<string, string | undefined> | undefined>(undefined);
  const reads = useRef<{ doc: ViewDocument; of: Map<string, string> } | undefined>(undefined);
  const opened = useRef(false);
  const limit = useRef(new FiringLimit());

  const run = useCallback((event: FiredEvent) => {
    const { doc: current, handlers: on } = latest.current;
    const triggers = current.triggers ?? [];
    for (const trigger of firedBy(triggers, event, states.current ?? {})) {
      const pressed = event.event === 'click' || (event.event === 'element' && event.press !== undefined);
      if (!pressed && !limit.current.allow(triggers.indexOf(trigger), Date.now())) continue;
      const node = 'node' in event ? event.node : undefined;
      const state = event.event === 'enter' || event.event === 'leave' ? event.state : node !== undefined ? states.current?.[node] : undefined;
      const actions = event.event === 'click' && event.row !== undefined && trigger.on.event === 'click' ? actionsForRow(trigger.do, trigger.on.row ?? {}, event.row)
        : trigger.on.event === 'element' && trigger.on.value ? actionsForRow(trigger.do, { [EVENT_VALUE]: '/value' }, { value: event.event === 'element' ? event.press?.value : undefined })
          : trigger.do;
      for (const action of actions ?? []) carryOut(action, { node, state }, on, event.event === 'click', pressed);
    }
  }, []);

  useEffect(() => {
    // Not shown — not drawn yet, or an editor back in its edit mode: showing it again is opening it again.
    if (!resolved) {
      opened.current = false;
      states.current = undefined;
      limit.current = new FiringLimit();
      return;
    }
    const now = Object.fromEntries(placedIn(resolved).map(part => [part.id, part.state]));
    // A part that reads something else than before — its variable took another value — has not entered or left a state: it
    // is about another thing now, seen for the first time.
    const { doc: shown } = latest.current;
    if (reads.current?.doc !== shown) {
      const of = new Map(placedIn(shown).map(part => [part.id, JSON.stringify(part.widget.bindings ?? {})]));
      const before = reads.current?.of;
      if (before && states.current) states.current = Object.fromEntries(Object.entries(states.current).filter(([id]) => before.get(id) === of.get(id)));
      reads.current = { doc: shown, of };
    }
    const changes = stateChanges(states.current, now);
    states.current = now;
    if (!opened.current) {
      opened.current = true;
      run({ event: 'open' });
    }
    for (const change of changes) run(change);
  }, [resolved, run]);

  // The parts a click does something on now — a part whose click triggers are all guarded shut is not offered as a button.
  const { linkOrigins } = handlers;
  const origins = linkOrigins?.join(' ');
  const [activatable, rowActivatable] = useMemo(() => {
    const now = Object.fromEntries(resolved ? placedIn(resolved).map(part => [part.id, part.state]) : []);
    const acting = triggersThatAct(doc.triggers, origins?.split(' ').filter(Boolean));
    return [clickableNow(acting, now), rowsClickableNow(acting, now)];
  }, [doc.triggers, resolved, origins]);
  const activate = useCallback((node: string, row?: Readonly<Record<string, unknown>>) => run({ event: 'click', node, ...(row !== undefined && { row }) }), [run]);
  const elementEvent = useCallback((node: string, name: string, press?: ElementPress) => run({ event: 'element', node, name, ...(press !== undefined && { press }) }), [run]);
  return { activatable, rowActivatable, activate, elementEvent };
}

function carryOut(action: TriggerAction, from: { node?: string; state?: string }, on: TriggerHandlers, clicked: boolean, pressed: boolean): void {
  switch (action.action) {
    case 'open-link': {
      const url = !action.fromData ? linkFor(action.url, { ...from, board: on.boardId }, { origins: on.linkOrigins })
        : clicked ? dataLinkFor(action.url, on.linkOrigins) : undefined;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    case 'focus':
      on.focus?.(action.node);
      return;
    case 'emit':
      on.onTrigger?.({ name: action.name, ...(from.node !== undefined && { node: from.node }), ...(from.state !== undefined && { state: from.state }), ...(on.boardId !== undefined && { board: on.boardId }) });
      return;
    case 'go-to-board':
      on.onNavigate?.({ board: action.board, ...(action.variables !== undefined && { variables: action.variables }) });
      return;
    case 'set-variable':
      // Only a person chooses: an element's code that raised the event does not.
      if (pressed) on.onVariable?.({ variable: action.variable, value: action.value });
      return;
  }
}

/** The box that holds all of `parts` on a canvas, or null when it draws none of them. */
export function partsRect(doc: ResolvedCanvasView, parts: readonly string[]): DocumentRect | null {
  const boxes = sizedNodes(doc).filter(n => parts.includes(n.id));
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map(b => b.x));
  const y = Math.min(...boxes.map(b => b.y));
  return { x, y, width: Math.max(...boxes.map(b => b.x + b.width)) - x, height: Math.max(...boxes.map(b => b.y + b.height)) - y };
}

/** Brings a part a trigger points at (`focus`) into view: on a canvas, its box (`focusOn`); in a grid, its cell, scrolled
 *  into view within `surface`. A part the board does not place is ignored. */
export function focusPart(doc: ResolvedViewDocument | null, node: string, focusOn: (rect: DocumentRect) => void, surface: HTMLElement | null): void {
  if (doc?.kind === 'canvas') {
    const box = sizedNodes(doc).find(n => n.id === node);
    if (box) focusOn({ x: box.x, y: box.y, width: box.width, height: box.height });
  } else {
    // An item, or a node of a canvas cell — whose cell is brought into view.
    const part = surface?.querySelector(`[data-item-id="${CSS.escape(node)}"]`) ?? surface?.querySelector(`[data-node-id="${CSS.escape(node)}"]`)?.closest('[data-item-id]');
    part?.scrollIntoView({ block: 'nearest' });
    const inCell = surface?.querySelector(`[data-node-id="${CSS.escape(node)}"]`);
    if (inCell) revealInCell(inCell);
  }
}
