import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { BoardAppearance, ElementDefinition, SymbolDefinition, ViewSkin } from '../view-document.js';
import { ELEMENT_EVENT_VALUE_LIMIT, elementEventName, elementEventValue, type ElementFrameMessage } from '../elements/frame.js';
import { elementDefinitionHash, elementFrameLabel } from '../elements/definition-hash.js';
import { regionChosen, type ElementPress, type ElementRegions } from '../triggers.js';
import { utilityWords } from '../elements/classes.js';
import { skinStyleImages } from './background-skin.js';
import { boardTheme, renderTemplateElement, templateElementStyle } from './element-template.js';

/** The origins this host lets an element load from — an element reaches an origin only when it declares it in
 *  `resources` and the host lists it here. Empty unless the host provides it: a board loads nothing from another
 *  origin by default. */
export const ElementOriginsContext = createContext<readonly string[]>([]);

/** Where the board's script elements' frames are served: an address the frame of element `name` is found under as
 *  `<this>/<name>/<definition hash>` — the board's server builds it from the definition it stores. `{definition}` in it
 *  is replaced by the definition's own label (`elementFrameLabel`), for a server that serves each definition from an
 *  origin of its own. Without one, a script element cannot be drawn and says so. */
export const ElementFrameContext = createContext<string | undefined>(undefined);

const FILL: CSSProperties = { width: '100%', height: '100%' };

const NOTICE_STYLE: CSSProperties = {
  ...FILL,
  boxSizing: 'border-box',
  display: 'grid',
  placeItems: 'center',
  padding: 4,
  border: '1px dashed currentColor',
  borderRadius: 4,
  font: '12px/1.3 system-ui, sans-serif',
  textAlign: 'center',
  opacity: 0.7,
};

/** How long a loaded frame has to say it is ready before its box says it did not start. */
const FRAME_READY_WAIT_MS = 3000;

/** How often a running frame is asked whether it still answers, and how long it has to answer before it is removed.
 *  A frame whose code never yields cannot answer; where the browser runs the frame in a process of its own (Chrome
 *  and Edge with site isolation) this page stays responsive and removes it. Elsewhere the loop holds the page too.
 *  Removing the frame does not end the loop: the browser keeps that process — which the board's other element
 *  frames share — running until it is restarted (measured), so they stop answering too and are removed in turn. */
export const FRAME_PING_INTERVAL_MS = 2000;
export const FRAME_STALL_MS = 6000;

const FRAME_STYLE: CSSProperties = { ...FILL, display: 'block', border: 0, background: 'transparent' };

const ERROR_STYLE: CSSProperties = {
  position: 'absolute',
  insetInline: 0,
  bottom: 0,
  padding: '2px 6px',
  font: '11px/1.4 system-ui, sans-serif',
  background: 'rgba(220, 38, 38, 0.9)',
  color: '#fff',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

export interface ElementViewProps {
  /** The element's definition, or `undefined` when its document defines none by that name. */
  definition: ElementDefinition | undefined;
  /** Its name, for what is shown when it cannot be drawn. */
  name: string;
  /** Set on the box the element is drawn in — what the part's frame says about its values. */
  style?: CSSProperties;
  /** Its resolved props — bound ones filled. */
  props: unknown;
  appearance?: BoardAppearance;
  /** The board's accent, in place of the theme's primary colour. */
  accent?: string;
  /** The board's skin — its palette, fonts and corners — set over the theme's tokens. */
  skin?: ViewSkin;
  /** The board's symbols, for a template element's `<use>`s. */
  symbols?: Record<string, SymbolDefinition>;
  /** An event the element raised: `ub.emit(name)` in a script element, or a click on a part of a template element's
   *  markup marked `data-ub-event="name"` — that one with `press`, and the text of the part's `data-ub-value` in it. */
  onEvent?: (name: string, press?: ElementPress) => void;
  /** A script element's event that carries a value (`ub.emit(name, value)`): its name and the value, as JSON the element's code cannot reach
   *  back into. A template element raises none. */
  onValue?: (name: string, value: unknown) => void;
  /** The event names something listens for. A template element's regions marked with one of them take the keyboard:
   *  focusable (`tabindex="0"`), a button to assistive technology (`role="button"`) unless the markup says otherwise,
   *  and raised by Enter or Space as by a click. One that chooses a value says whether it is the one chosen now: `data-ub-chosen` on
   *  the chosen, and `aria-pressed` (`aria-selected` or `aria-checked` where its role takes that) on each. */
  events?: ElementRegions;
  /** Told the words a template element's drawing says, each time it is drawn — for a button that is named by them. */
  onWords?: (words: string) => void;
}

/**
 * The words a drawing says: its texts, and the `aria-label` or `alt` its markup carries in place of what is under it.
 * Read here and not left to the browser: a name taken from a button's content stops at an `<article>`, `<main>`,
 * `<figure>` or `<nav>`, and an element drawn in one would be a button without a name. What the element's CSS does not
 * show is not said — unless the whole drawing is out of sight, where nothing tells the two apart.
 */
function wordsOf(host: Element, root: ShadowRoot): string {
  const seen = (e: Element) => typeof e.checkVisibility !== 'function' || e.checkVisibility({ visibilityProperty: true });
  const shown = seen(host);
  const said: string[] = [];
  const read = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) said.push(node.textContent ?? '');
    if (!(node instanceof Element)) return;
    if (node.localName === 'style' || node.getAttribute('aria-hidden') === 'true') return;
    // `display: contents` has no box of its own, and what is in it shows.
    if (shown && !seen(node) && getComputedStyle(node).display !== 'contents') return;
    const label = (node.getAttribute('aria-label') ?? node.getAttribute('alt') ?? '').trim();
    if (label !== '') said.push(label);
    else node.childNodes.forEach(read);
  };
  root.childNodes.forEach(read);
  return said.join(' ').replace(/\s+/g, ' ').trim();
}

/** What says, on an element of a role, that it is the one chosen. */
const CHOSEN_STATE: Record<string, string> = { button: 'aria-pressed', option: 'aria-selected', tab: 'aria-selected', row: 'aria-selected', gridcell: 'aria-selected', treeitem: 'aria-selected', radio: 'aria-checked', menuitemradio: 'aria-checked' };

/** The longest value a region may hand on — what a variable may hold. */
const REGION_VALUE_LIMIT = 200;

/** What a region pressed hands on: its `data-ub-value`, unless it is empty or too long to be one. */
function pressOn(region: Element): ElementPress {
  const value = region.getAttribute('data-ub-value');
  return value !== null && value !== '' && value.length <= REGION_VALUE_LIMIT ? { value } : {};
}

/** Makes the regions some trigger listens for reachable, and marks the one chosen. */
function markRegions(root: ParentNode, events: ElementRegions | undefined): void {
  for (const region of root.querySelectorAll('[data-ub-event]')) {
    const choices = events?.get(region.getAttribute('data-ub-event') ?? '');
    if (!choices) continue;
    if (!region.hasAttribute('tabindex')) region.setAttribute('tabindex', '0');
    if (!region.hasAttribute('role')) region.setAttribute('role', 'button');
    const chosen = regionChosen(choices, pressOn(region).value);
    if (chosen === undefined) continue;
    region.toggleAttribute('data-ub-chosen', chosen);
    const state = CHOSEN_STATE[region.getAttribute('role') ?? ''];
    if (state) region.setAttribute(state, String(chosen));
  }
}

/** The sheet a definition's CSS was built into, for the document it was built for: one for every part that draws the definition. */
const elementSheets = new WeakMap<ElementDefinition, { css: string; owner: Document; sheet: CSSStyleSheet }>();
const sheetCss = new WeakMap<CSSStyleSheet, string>();

/**
 * Gives an element's root its CSS. A constructed sheet, which a page's content security policy lets through — a
 * `<style>` element is refused by one whose `style-src` has no `'unsafe-inline'`, and the element would draw bare.
 * Where the document builds none (a DOM without a browser), a `<style>` ahead of the markup.
 */
function placeStyle(root: ShadowRoot, markup: DocumentFragment, definition: ElementDefinition, css: string): void {
  const owner = root.ownerDocument;
  const Sheet = owner.defaultView?.CSSStyleSheet;
  if (!Sheet || !('replaceSync' in Sheet.prototype) || !('adoptedStyleSheets' in root)) {
    const style = owner.createElement('style');
    style.textContent = css;
    markup.prepend(style);
    return;
  }
  const placed = root.adoptedStyleSheets[0];
  if (placed && sheetCss.get(placed) === css) return;
  let built = elementSheets.get(definition);
  if (!built || built.css !== css || built.owner !== owner) {
    const sheet = new Sheet();
    sheet.replaceSync(css);
    sheetCss.set(sheet, css);
    elementSheets.set(definition, (built = { css, owner, sheet }));
  }
  root.adoptedStyleSheets = [built.sheet];
}

/**
 * One placed element. A template element is drawn into an isolated root of its own: its CSS reaches only its markup,
 * the page's CSS does not reach in, and only the board's theme variables (`--u-widget-*`) pass through. A script
 * element runs in a sandboxed frame its server builds — a frame of its own origin, with no network — and receives
 * its props by message. An element it cannot draw says so in its box rather than leaving it blank.
 */
export function ElementView({ definition, name, props, style, appearance = 'light', accent, skin, symbols, onEvent, onValue, events, onWords }: ElementViewProps) {
  const frames = useContext(ElementFrameContext);
  const theme = useMemo(() => boardTheme(appearance, accent, skin), [appearance, accent, skin]);
  if (!definition) return <div style={NOTICE_STYLE} data-element-notice="">{`No element “${name}”`}</div>;
  if (definition.render === 'script') {
    if (!frames) return <div style={NOTICE_STYLE} data-element-notice="">{`“${name}” runs a script — shown where the board is served`}</div>;
    return <ScriptElement name={name} definition={definition} frames={frames} props={props} style={style} appearance={appearance} theme={theme} onEvent={onEvent} onValue={onValue} />;
  }
  return <TemplateElement definition={definition} name={name} props={props} style={style} theme={theme} skin={skin} symbols={symbols} onEvent={onEvent} events={events} onWords={onWords} />;
}

/**
 * The CSS of a template's class words, `''` for one that uses none. The compiler is fetched the first time a board needs it; until its CSS is
 * there the element is `undefined` — kept out of sight, rather than shown without its look for a moment.
 */
function useClassCss(definition: ElementDefinition, skin: ViewSkin | undefined): string | undefined {
  const looks = skin?.looks;
  const wanted = useMemo(() => definition.statuses !== undefined || utilityWords(definition).length > 0, [definition]);
  const [made, setMade] = useState<{ definition: ElementDefinition; looks: ViewSkin['looks']; css: string }>();
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    const done = (css: string) => {
      if (current) setMade({ definition, looks, css });
    };
    import('../elements/class-css.js').then(compiler => compiler.classCss(definition, { looks, statuses: definition.statuses })).then(done, () => done(''));
    return () => {
      current = false;
    };
  }, [wanted, definition, looks]);
  if (!wanted) return '';
  return made?.definition === definition && made.looks === looks ? made.css : undefined;
}

function TemplateElement({ definition, name, props, style, theme, skin, symbols, onEvent, events, onWords }: { definition: ElementDefinition; name: string; props: unknown; style?: CSSProperties; theme: Record<string, string>; skin?: ViewSkin; symbols?: Record<string, SymbolDefinition>; onEvent?: (name: string, press?: ElementPress) => void; events?: ElementRegions; onWords?: (words: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  // the pictures its style draws follow the skin as the background does (the style is held to its policy as it is drawn, after this)
  const drawn = useMemo(() => (definition.style && skin ? { ...definition, style: skinStyleImages(definition.style, skin) } : definition), [definition, skin]);
  const origins = useContext(ElementOriginsContext);
  const classes = useClassCss(definition, skin);
  const latest = useRef({ onEvent, events });
  useLayoutEffect(() => {
    latest.current = { onEvent, events };
  });
  // A click inside the markup reaches the host retargeted; its path still names the part clicked. The nearest part
  // marked `data-ub-event` names the event.
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const onClick = (event: Event) => {
      for (const target of event.composedPath()) {
        if (target === element) return;
        if (!(target instanceof Element)) continue;
        const named = target.getAttribute('data-ub-event');
        if (named) {
          if (named.length <= 64) latest.current.onEvent?.(named, pressOn(target));
          return;
        }
      }
    };
    // What a click on a listened region does, Enter or Space on it does (WCAG 2.1.1) — and only that: the part around
    // it, a button itself when clicking it does something, is not also pressed.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.composedPath()[0];
      if (!(target instanceof Element)) return;
      const named = target.getAttribute('data-ub-event');
      if (!named || !latest.current.events?.has(named)) return;
      event.preventDefault();
      event.stopPropagation();
      latest.current.onEvent?.(named, pressOn(target));
    };
    element.addEventListener('click', onClick);
    element.addEventListener('keydown', onKey);
    return () => {
      element.removeEventListener('click', onClick);
      element.removeEventListener('keydown', onKey);
    };
  }, []);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const root = element.shadowRoot ?? element.attachShadow({ mode: 'open' });
    const next = renderTemplateElement(drawn, props, element.ownerDocument, origins, symbols);
    markRegions(next, events);
    // The mark of the region chosen moves on what is drawn already: a choice does not replace the list it was made in.
    markRegions(root, events);
    placeStyle(root, next, drawn, templateElementStyle(drawn, origins, classes));
    // A redraw that comes out the same leaves the parts where they are. A host that re-reads its data on an interval
    // hands over new `props` each time; replacing the parts would detach the one a pointer is pressed on (the browser
    // then fires no `click` at release) and drop the focus a keyboard user holds on a listened region.
    const here = Array.from(root.childNodes);
    const there = Array.from(next.childNodes);
    if (here.length === there.length && here.every((node, i) => node.isEqualNode(there[i]))) return;
    root.replaceChildren(next);
  }, [drawn, props, origins, symbols, events, classes]);
  // After the drawing above, and on its own: a part that becomes a button later is drawn already.
  useLayoutEffect(() => {
    if (onWords && host.current?.shadowRoot) onWords(wordsOf(host.current, host.current.shadowRoot));
  }, [drawn, props, origins, symbols, events, onWords]);
  return <div ref={host} style={{ ...FILL, ...(theme as CSSProperties), ...style, ...(classes === undefined && { visibility: 'hidden' }) }} data-element={name} />;
}

/** A script element's frame. `sandbox="allow-scripts"` without `allow-same-origin` gives it an origin of its own: it
 *  cannot reach this page, its storage or the viewer's session. A frame off screen is not loaded until it nears it. */
function ScriptElement({ name, definition, frames, props, style, appearance, theme, onEvent, onValue }: { name: string; definition: ElementDefinition; frames: string; props: unknown; style?: CSSProperties; appearance: BoardAppearance; theme: Record<string, string>; onEvent?: (name: string) => void; onValue?: (name: string, value: unknown) => void }) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    let current = true;
    void elementDefinitionHash(definition).then(hash => {
      if (current) setUrl(`${frames.replaceAll('{definition}', elementFrameLabel(hash))}/${encodeURIComponent(name)}/${hash}`);
    });
    return () => {
      current = false;
    };
  }, [definition, frames, name]);

  // A frame of its own for each address: what one frame said (ready, an error) does not carry over to the next.
  return (
    <div style={{ ...FILL, position: 'relative', ...style }} data-element={name}>
      {url && <ElementFrame key={url} name={name} url={url} props={props} appearance={appearance} theme={theme} onEvent={onEvent} onValue={onValue} />}
    </div>
  );
}

function ElementFrame({ name, url, props, appearance, theme, onEvent, onValue }: { name: string; url: string; props: unknown; appearance: BoardAppearance; theme: Record<string, string>; onEvent?: (name: string) => void; onValue?: (name: string, value: unknown) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(onEvent);
  const latestValue = useRef(onValue);
  useLayoutEffect(() => {
    latest.current = onEvent;
    latestValue.current = onValue;
  });
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [silent, setSilent] = useState(false);
  const [error, setError] = useState<string>();
  const [heartbeat, setHeartbeat] = useState(false);
  const [stalled, setStalled] = useState(false);
  // When the last ping that has not been answered was sent.
  const unanswered = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const message = event.data as ElementFrameMessage | undefined;
      if (message?.type === 'ub:ready') {
        setReady(true);
        setHeartbeat(message.heartbeat === true);
      } else if (message?.type === 'ub:pong') unanswered.current = undefined;
      else if (message?.type === 'ub:error') setError(String(message.message).slice(0, 300));
      else {
        const named = elementEventName(message);
        if (named !== undefined) {
          latest.current?.(named);
          const { value, invalid } = elementEventValue(message);
          if (invalid) setError(`"${named}" carries a value that is not JSON of at most ${ELEMENT_EVENT_VALUE_LIMIT} characters — it was not passed on`);
          else if (value !== undefined) latestValue.current?.(named, value);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const message: ElementFrameMessage = { type: 'ub:props', props, appearance, theme };
    // The frame's origin is its own, which no name can be given for: '*' — the props are what the board shows anyway.
    frame.current?.contentWindow?.postMessage(message, '*');
  }, [ready, props, appearance, theme]);

  // A frame that loaded but never said it was ready is not one this element drew: its definition was edited since
  // the board was saved (the server holds no such frame), or its server is not a U-Board server. Until the frame says
  // it is ready it stays hidden, so neither an error page nor a half-drawn element shows.
  useEffect(() => {
    if (!loaded || ready) return;
    const timer = window.setTimeout(() => setSilent(true), FRAME_READY_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [loaded, ready]);

  // A running frame is asked, one ping at a time, whether it still answers; one that leaves a ping unanswered for
  // FRAME_STALL_MS is removed, which stops its code. The age counts from when the ping was sent, so a page whose timers
  // a browser slows down (a background tab) never mistakes its own delay for the frame's.
  useEffect(() => {
    if (!ready || !heartbeat || stalled) return;
    const timer = window.setInterval(() => {
      const sent = unanswered.current;
      if (sent === undefined) {
        unanswered.current = Date.now();
        frame.current?.contentWindow?.postMessage({ type: 'ub:ping' } satisfies ElementFrameMessage, '*');
      } else if (Date.now() - sent > FRAME_STALL_MS) {
        setStalled(true);
      }
    }, FRAME_PING_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [ready, heartbeat, stalled]);

  if (stalled) {
    return (
      <div style={{ ...NOTICE_STYLE, position: 'absolute', inset: 0 }} data-element-notice="" role="status">
        {`“${name}” stopped answering and was stopped — a script element’s code may never finish`}
      </div>
    );
  }

  return (
    <>
      <iframe
        ref={frame}
        src={url}
        title={name}
        sandbox="allow-scripts"
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        style={{ ...FRAME_STYLE, visibility: ready ? 'visible' : 'hidden' }}
      />
      {silent && !ready && (
        <div style={{ ...NOTICE_STYLE, position: 'absolute', inset: 0 }} data-element-notice="">
          {`“${name}” did not start — if it was edited, save the board`}
        </div>
      )}
      {error && (
        <div role="status" style={ERROR_STYLE} title={error} data-element-error="">
          {error}
        </div>
      )}
    </>
  );
}

const NO_ORIGINS: readonly string[] = [];

/** What a host tells the elements of a board it shows: the origins they may load from (none by default) and where
 *  a script element's frame is served. */
export interface ElementHostProps {
  origins?: readonly string[];
  frames?: string;
  children: ReactNode;
}

export function ElementHost({ origins = NO_ORIGINS, frames, children }: ElementHostProps) {
  return (
    <ElementOriginsContext value={origins}>
      <ElementFrameContext value={frames}>{children}</ElementFrameContext>
    </ElementOriginsContext>
  );
}
