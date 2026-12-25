import type { CSSProperties, KeyboardEvent } from 'react';
import { UWidget } from '@iyulab/u-widgets/react';
import '@iyulab/u-widgets';
import { needChartEntry } from './chart-entry.js';
import type { ResolvedWidget } from '../adapter.js';
import type { BoardAppearance, ElementDefinition, StateLook, SymbolDefinition, ViewSkin } from '../view-document.js';
import { elementNameOf } from '../elements/element-type.js';
import { ElementView } from './element-view.js';
import { accentTokens, skinTokens, titleTokens } from './element-template.js';
import { drawingColor } from '../theme-colors.js';
import { HELD_STYLE, QUALITY_BADGE_STYLE, QUALITY_FRAME_STYLE, frameBinding, qualityLook } from '../quality-presentation.js';
import { describeQuality, DEFAULT_QUALITY_TEXT, type QualitySummary, type QualityText } from '../quality-text.js';
import { inputOf, type PartInput } from '../board-input.js';
import { metaLines } from '../value-meta.js';

// Standard visually-hidden ("sr-only") technique: present in the accessibility tree, invisible
// on screen. Kept off the frame `<div>` itself and off `UWidget` — each `uw-*` custom element
// already renders its own role (e.g. `role="list"`/`"meter"`/`"img"`) inside its shadow root, and
// a `title` attribute or a border-style change carries no text for `aria-live` to observe. This
// sibling node exists purely to hold the announced text in the light DOM, next to (not wrapping)
// the widget, so it can't collide with either.
const VISUALLY_HIDDEN_STYLE: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

const WIDGET_FILL_STYLE: CSSProperties = { width: '100%', height: '100%' };

// The visible half of a node's quality, for a screen nobody hovers over or listens to — a wall display.
// The frame tells how current the value is (by style as well as colour); this says why, and how old
// it is, in a few words on a tag just above the frame's top-left corner — outside the widget, so it
// covers none of it, and in full however narrow the node: cut to fit, the age (the part that matters
// most) would be the first to go. Hidden from assistive technology: the status region below announces
// the full text.
// What the board shows must be what it prints: a browser leaves backgrounds out of a page it prints unless asked, and a mark
// that says a value is not current (the badge's fill, a state's colour) is one of them. Inherited, so the widget inside prints
// in its tones as well.
const PRINT_EXACT_STYLE: CSSProperties = { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' };

const BADGE_STYLE: CSSProperties = {
  position: 'absolute',
  left: 0,
  bottom: '100%',
  marginBottom: 2,
  whiteSpace: 'nowrap',
  boxSizing: 'border-box',
  padding: '1px 6px',
  borderRadius: 4,
  font: '600 11px/1.4 system-ui, sans-serif',
  pointerEvents: 'none',
  zIndex: 1,
};

/** The few words on a node's mark: the cause of its headline binding's state when the adapter gave
 *  one, else the state; for a stale value, how long ago it was obtained. */
function badgeText(widget: QualitySummary, key: string, text: QualityText, now: number): string | undefined {
  const quality = widget.quality[key];
  if (!quality || quality === 'live') return undefined;
  const reason = widget.reasons?.[key];
  const what = reason ? text.brief.reason[reason] : text.brief.quality[quality];
  if (!what) return undefined;
  const observed = quality === 'stale' && widget.observedAt?.[key] ? Date.parse(widget.observedAt[key]) : NaN;
  return Number.isNaN(observed) ? what : `${what} · ${text.age(now - observed)}`;
}

/**
 * What u-widgets is given for a widget: its type and props, with the skin's frame as its `options.frame` where the widget names none.
 * The part's own `titles` is the board's, not the widget's: it leaves the options and becomes the title's tokens (`partTitles`).
 */
function withSkinFrame(widget: ResolvedWidget, skin: ViewSkin | undefined) {
  const spec = { widget: widget.type, ...widget.props };
  const { titles: _titles, ...options } = ((spec as { options?: Record<string, unknown> }).options ?? {});
  const hasOptions = (spec as { options?: unknown }).options !== undefined;
  const named = hasOptions ? { ...spec, options } : spec;
  if (skin?.frame === undefined) return named;
  return options.frame === undefined ? { ...named, options: { ...options, frame: skin.frame } } : named;
}

/** The title style a part names for itself, in place of the skin's: its tokens, set on the widget after the skin's. */
function partTitles(widget: ResolvedWidget): Record<string, string> {
  const titles = (widget.props as { options?: { titles?: unknown } }).options?.titles;
  return titles === 'plain' || titles === 'band' || titles === 'tab' ? titleTokens(titles, true) : {};
}

export interface NodeFrameProps {
  /** The resolved widget to draw. */
  widget: ResolvedWidget;
  /** The board's tone — the widget takes its palette (light by default). */
  appearance?: BoardAppearance;
  /** The board's accent, in place of the palette's primary colour. */
  accent?: string;
  /** The board's skin — its palette, fonts and corners — set over the theme's tokens. */
  skin?: ViewSkin;
  /** The board's symbols, for an element that places them. */
  symbols?: Record<string, SymbolDefinition>;
  /** Words for the connection-quality tooltip, mark and announcement (English by default). */
  qualityText?: QualityText;
  /** The time a stale value's age is measured to, in epoch milliseconds — read by the caller when it draws, so a
   *  re-render of the same values does not change what they say. */
  now: number;
  /** The language the widget speaks (BCP 47). Left out, it follows the page's. */
  locale?: string;
  /** The elements the board defines — what a widget of type `element:<name>` draws. */
  elements?: Record<string, ElementDefinition>;
  /** The canvas node this frame draws, marked on it as `data-node-id` — how a page (a test, a tool taking a picture
   *  of one node) finds a node on screen. */
  nodeId?: string;
  /** The state the part is in (`StateRule`), marked on it as `data-state` and named first in what it says about itself. */
  state?: string;
  /** How each state is shown, by name — the part’s `states.looks`. */
  looks?: Record<string, StateLook>;
  /** The part is marked out from the others like it (`Placed.highlight`) — a ring in the board's accent around it, apart from its state. */
  highlighted?: boolean;
  /** Whether the part is the one chosen among those a click chooses from (`Placed.chosen`) — said as a pressed button. */
  chosen?: boolean;
  /** The part is faded (`Placed.dim`) — drawn at a fraction of its strength while the rest of its kind stands out. */
  dimmed?: boolean;
  /** What a click on the part does (a board’s `click` trigger) — the frame then is a button, Enter and Space included. */
  onActivate?: () => void;
  /** An event the part's element raised (`ElementView`'s `onEvent`). */
  onElementEvent?: (name: string) => void;
  /** What a person typed into the part, or confirmed on it (a `form`, a `confirm`) — told to the host, written nowhere. */
  onInput?: (input: PartInput) => void;
  /** What the part is called — a canvas node's caption. A part a click does something on is a button named by it, or
   *  by its id when it has none: a widget's drawing is no name (a chart has no text). */
  name?: string;
  /** The names of the element events a trigger listens for on this part — its marked regions that take the keyboard. */
  elementEvents?: ReadonlySet<string>;
}

/**
 * One placed widget as a board shows it, whatever the kind places it: the widget filling the box it is
 * given, a frame that tells how current its values are, a mark that says why, and a status region that
 * announces it. A canvas node gives it the node's box; a grid item, its cell.
 *
 * u-widgets fits a host height in both directions: a chart fills it and lays itself out compactly when
 * small, media (a gauge, an image) scales down whole, and content that runs on (a table, a list) scrolls
 * inside. Nothing spills over a neighbour.
 *
 * When it has states, the one it is in is named on it and drawn by its look around the frame — never in place of the
 * quality’s border.
 */
export function NodeFrame({ widget, appearance, accent, skin, symbols, qualityText = DEFAULT_QUALITY_TEXT, now, locale, elements, nodeId, state, looks, highlighted, chosen, dimmed, onActivate, onElementEvent, onInput, elementEvents, name }: NodeFrameProps) {
  const key = frameBinding(widget.quality, widget.type);
  const quality = key === undefined ? undefined : widget.quality[key];
  const frameStyle = quality ? QUALITY_FRAME_STYLE[qualityLook(quality, key === undefined ? undefined : widget.reasons?.[key])] : undefined;
  // On the drawing itself, not the frame: the frame's edge, the tag on it and the ring of a state keep their colours.
  const held = quality !== undefined && qualityLook(quality, key === undefined ? undefined : widget.reasons?.[key]) === 'stale' ? HELD_STYLE : undefined;
  const look = state !== undefined ? looks?.[state] : undefined;
  const said = describeQuality(widget, { text: qualityText, now });
  const label = state !== undefined ? (said ? `${state} — ${said}` : state) : said;
  const badge = key === undefined ? undefined : badgeText(widget, key, qualityText, now);
  // What the adapter said about the headline value — the one the frame's quality is read from, else the first that said something.
  const note = metaLines(widget.meta?.[key ?? ''] ?? Object.values(widget.meta ?? {})[0]);
  const noted = note.length > 0 ? note.join('\n') : undefined;
  const element = elementNameOf(widget.type);
  // Whatever way a board reaches the screen, a chart drawn here has its entry loading (a viewer with the document
  // starts it earlier, before the first reading is back).
  needChartEntry([widget.type]);

  return (
    <div
      className={look?.blink ? (look.outline ? 'ub-state-blink ub-state-blink--ring' : 'ub-state-blink') : undefined}
      style={{
        position: 'relative', width: '100%', height: '100%', ...PRINT_EXACT_STYLE, ...frameStyle,
        ...(look?.outline && { boxShadow: `0 0 0 3px ${drawingColor(look.outline, appearance ?? 'light', accent)}` }),
        ...(look?.hidden && { visibility: 'hidden' as const }),
        ...(dimmed && { opacity: 0.35 }),
        ...(highlighted && { outline: `3px solid ${drawingColor('accent', appearance ?? 'light', accent)}`, outlineOffset: 2, ...(skin?.radius !== undefined && { borderRadius: skin.radius }) }),
        ...(onActivate && { cursor: 'pointer' }),
      }}
      {...(onActivate && {
        role: 'button',
        ...(chosen !== undefined && { 'aria-pressed': chosen }),
        'aria-label': name?.trim() || nodeId,
        tabIndex: 0,
        onClick: onActivate,
        onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
          if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          onActivate();
        },
      })}
      title={noted === undefined ? label : label === undefined ? noted : `${label}\n${noted}`}
      {...(nodeId !== undefined && { 'data-node-id': nodeId })}
      {...(quality && quality !== 'live' && { 'data-quality': quality })}
      {...(state !== undefined && { 'data-state': state })}
      {...(highlighted && { 'data-highlighted': '' })}
      {...(dimmed && { 'data-dimmed': '' })}
    >
      {element !== undefined ? (
        <ElementView definition={elements?.[element]} name={element} props={widget.props ?? {}} style={held} appearance={appearance} accent={accent} skin={skin} symbols={symbols} onEvent={onElementEvent} onValue={onInput && ((name, value) => onInput({ type: 'element', name, value }))} events={elementEvents} />
      ) : (
        // u-widgets takes one `spec` object with `widget` as the type discriminator alongside
        // `data`/`mapping`/`options` — `type` + `props` recombine into exactly that shape.
        <UWidget spec={withSkinFrame(widget, skin)} {...(onInput && { onWidgetEvent: (event: CustomEvent) => { const input = inputOf(event.detail); if (input) onInput(input); } })} style={{ ...WIDGET_FILL_STYLE, ...accentTokens(accent), ...skinTokens(skin), ...partTitles(widget), ...widget.tokens, ...held }} theme={appearance ?? 'light'} locale={locale} />
      )}
      {badge && quality && (
        <span aria-hidden="true" data-quality-badge="" style={{ ...BADGE_STYLE, ...QUALITY_BADGE_STYLE[quality] }}>
          {badge}
        </span>
      )}
      <span role="status" aria-live="polite" style={VISUALLY_HIDDEN_STYLE}>
        {label ?? ''}
      </span>
    </div>
  );
}
