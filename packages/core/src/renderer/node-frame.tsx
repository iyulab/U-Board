import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { UWidget } from '@iyulab/u-widgets/react';
import '@iyulab/u-widgets';
import { isChartType, needChartEntry, useChartEntryComing } from './chart-entry.js';
import type { ResolvedWidget } from '../adapter.js';
import type { BoardAppearance, ElementDefinition, ItemChoice, StateLook, SymbolDefinition, ViewSkin } from '../view-document.js';
import { elementNameOf } from '../elements/element-type.js';
import { ElementView } from './element-view.js';
import { accentTokens, skinTokens, titleTokens } from './element-template.js';
import { drawingColor } from '../theme-colors.js';
import { HELD_STYLE, QUALITY_BADGE_STYLE, QUALITY_FRAME_STYLE, frameBinding, qualityLook } from '../quality-presentation.js';
import { describeQuality, staleFor, DEFAULT_QUALITY_TEXT, type QualitySummary, type QualityText } from '../quality-text.js';
import { inputOf, itemOf, type PartInput } from '../board-input.js';
import { itemChosen, type ElementPress, type ElementRegions } from '../triggers.js';
import { metaLines } from '../value-meta.js';
import { PointedLabel, pointedRing, usePointed, type PointedPart } from './pointing.js';
import { VISUALLY_HIDDEN_STYLE } from './visually-hidden.js';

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
 *  one, else the state; for a stale value, how long ago it was obtained — or last changed. */
function badgeText(widget: QualitySummary, key: string, text: QualityText, now: number): string | undefined {
  const quality = widget.quality[key];
  if (!quality || quality === 'live') return undefined;
  const reason = widget.reasons?.[key];
  const what = reason ? text.brief.reason[reason] : text.brief.quality[quality];
  if (!what) return undefined;
  const age = staleFor(widget, key, now);
  return age === undefined ? what : `${what} · ${text.age(age)}`;
}

/**
 * What u-widgets is given for a widget: its type and props, with the skin's frame as its `options.frame` where the widget names none.
 * The part's own `titles` is the board's, not the widget's: it leaves the options and becomes the title's tokens (`partTitles`).
 */
function withSkinFrame(widget: ResolvedWidget, skin: ViewSkin | undefined) {
  const spec = { widget: widget.type, ...widget.props };
  const { titles: _titles, ...options } = ((spec as { options?: Record<string, unknown> }).options ?? {});
  if (Array.isArray(options.referenceLines)) options.referenceLines = drawnLines(options.referenceLines);
  const hasOptions = (spec as { options?: unknown }).options !== undefined;
  const named = hasOptions ? { ...spec, options } : spec;
  const frame = options.frame ?? skin?.frame;
  if (frame === undefined) return named;
  // A dense board's frames are all compact, whatever is in them: one inset, so that the titles of a chart and of a table beside it line up.
  return { ...named, options: { ...options, frame, ...(skin?.density === 'compact' && options.compact === undefined && { compact: true }) } };
}

/** What a chart a click chooses an item of reads its items by: the items, and the field on its axis. `undefined` for any other part. */
function chartItems(widget: ResolvedWidget): { items: readonly unknown[]; x: string | undefined } | undefined {
  if (!isChartType(widget.type)) return undefined;
  const { data, mapping } = widget.props as { data?: unknown; mapping?: { x?: unknown } };
  return { items: Array.isArray(data) ? data : [], x: typeof mapping?.x === 'string' ? mapping.x : undefined };
}

/** A chart whose categories a click chooses from: they take the pointer and the keyboard, and the one chosen now is picked out. */
function withChoices(widget: ResolvedWidget, choice: ItemChoice | undefined): ResolvedWidget {
  const chart = chartItems(widget);
  if (chart === undefined) return widget;
  const { items, x } = chart;
  const chosen = choice && items.find(item => typeof item === 'object' && item !== null && itemChosen(choice, item as Record<string, unknown>)) as Record<string, unknown> | undefined;
  const options = { ...(widget.props as { options?: object }).options, selectable: true, ...(choice && { selected: chosen === undefined || x === undefined ? '' : String(chosen[x] ?? '') }) };
  return { ...widget, props: { ...widget.props, options } };
}

/** A chart's reference lines as it draws them: one read from a list is a line per item, in the names the picture gave (`$value`, `$label`
 *  …) so a field of the source's own called `color` paints nothing, and a line whose value has not been read is left out. */
function drawnLines(lines: readonly unknown[]): unknown[] {
  const own = (row: unknown) => Object.fromEntries(Object.entries(row ?? {}).filter(([key]) => key.startsWith('$')).map(([key, value]) => [key.slice(1), value]));
  return lines
    .flatMap(line => (Array.isArray(line) ? line.map(own) : [line]))
    .filter(line => { const value = (line as { value?: unknown } | null)?.value; return value !== undefined && value !== null && value !== ''; });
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
  /** The board itself says that it is not updating, and since when: the part keeps its value drained and does not say so once more — no tag,
   *  and a frame only where there is no value to look at. */
  notUpdating?: boolean;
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
  /** The grid item's id: the name of an element that is a button and says nothing. A prepared widget in a grid is named by
   *  what is in it, which the browser reads by itself. */
  itemId?: string;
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
  /** The part is one the host points at now (`Pointing`), and as what — a ring and a label over whatever the board itself says of it. */
  pointed?: PointedPart;
  /** The host points at others: this one is faded meanwhile. */
  faded?: boolean;
  /** What a click on the part does (a board’s `click` trigger) — the frame then is a button, Enter and Space included. */
  onActivate?: () => void;
  /** What a click on a row of the part's table or list, or on a category of its chart, does, with the item it shows. Those are then what is
   *  pressed — each takes the keyboard by itself — and not the frame. */
  onRowActivate?: (row: Readonly<Record<string, unknown>>) => void;
  /** What such a click sets (`Placed.choosesItem`) — a chart picks out the category of the item chosen now. */
  choosesItem?: ItemChoice;
  /** An event the part's element raised (`ElementView`'s `onEvent`). */
  onElementEvent?: (name: string, press?: ElementPress) => void;
  /** What a person typed into the part, or confirmed on it (a `form`, a `confirm`) — told to the host, written nowhere. */
  onInput?: (input: PartInput) => void;
  /** What the part is called — a canvas node's caption. A part a click does something on is a button named by it, or
   *  by its id when it has none: a widget's drawing is no name (a chart has no text). */
  name?: string;
  /** The element events a trigger listens for on this part — its marked regions that take the keyboard — and what each chooses. */
  elementEvents?: ElementRegions;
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
export function NodeFrame(props: NodeFrameProps) {
  if (props.widget.waiting) return <WaitingFrame {...props} />;
  if (isChartType(props.widget.type)) return <ChartFrame {...props} />;
  return isTemplate(props) ? <TemplateFrame {...props} /> : drawFrame(props);
}

/** A part on a board: its frame, as the viewer's host points at it now or at others. */
export function BoardPart(props: NodeFrameProps) {
  return <NodeFrame {...props} {...usePointed(props.nodeId ?? props.itemId)} />;
}

/** A chart waits in its place while the entry that draws it is on its way. Whatever way a board reaches the screen, a chart
 *  drawn here has its entry loading (a viewer with the document starts it earlier, before the first reading is back). */
function ChartFrame(props: NodeFrameProps) {
  needChartEntry([props.widget.type]);
  return useChartEntryComing() ? <WaitingFrame {...props} /> : drawFrame(props);
}

/** A template element is markup in this page: as a button without a caption, it is named by what it says, once it is drawn. */
function TemplateFrame(props: NodeFrameProps) {
  const [words, setWords] = useState('');
  return drawFrame(props, words, setWords);
}

function isTemplate({ widget, elements }: NodeFrameProps): boolean {
  const element = elementNameOf(widget.type);
  return element !== undefined && elements?.[element]?.render === 'template';
}

/** The lines of a part that waits: a quiet grey, the same on light and dark. */
const WAITING_INK = 'rgb(127 127 127 / 16%)';

/** A part whose sources have not answered, or whose chart's code is on its way: its own frame and title, over lines where its content will stand. A drawing of the board's own has
 *  neither, so its box is only tinted. */
function WaitingFrame({ widget, appearance, accent, skin, locale, nodeId, pointed, faded }: NodeFrameProps) {
  // A single value's widget keeps its title beside the value.
  const { title: own, description, data } = widget.props as { title?: unknown; description?: unknown; data?: { title?: unknown; label?: unknown } | null };
  const title = own ?? data?.title ?? data?.label;
  const described = typeof description === 'string' && description !== '';
  const element = elementNameOf(widget.type) !== undefined;
  const frame = withSkinFrame({ ...widget, props: { options: { frame: (widget.props as { options?: { frame?: unknown } }).options?.frame } } }, skin);
  return (
    <div data-waiting="" style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', ...(element && { background: WAITING_INK, borderRadius: 4 }), ...(faded && { opacity: 0.35 }), ...(pointed && pointedRing(appearance, accent)) }} {...(pointed && { 'data-pointed': '' })} {...(faded && { 'data-faded': '' })} {...(nodeId !== undefined && { 'data-node-id': nodeId })}>
      {!element && (
        <>
          <UWidget spec={{ ...frame, widget: 'markdown', data: { content: '' }, ...(typeof title === 'string' && title !== '' && { title }), ...(described && { description }) }} style={{ ...WIDGET_FILL_STYLE, ...accentTokens(accent), ...skinTokens(skin), ...partTitles(widget), ...widget.tokens }} theme={appearance ?? 'light'} locale={locale} />
          <div aria-hidden="true" style={{ position: 'absolute', insetInline: 12, top: described ? 66 : 48, height: 62, maxWidth: 240, backgroundImage: `repeating-linear-gradient(to bottom, ${WAITING_INK} 0 10px, transparent 10px 26px)` }} />
        </>
      )}
    </div>
  );
}

/** The frame of a part that is drawn, not waiting. */
export function drawFrame({ widget, appearance, accent, skin, symbols, qualityText = DEFAULT_QUALITY_TEXT, notUpdating, now, locale, elements, nodeId, itemId, state, looks, highlighted, chosen, dimmed, pointed, faded, onActivate, onRowActivate, choosesItem, onElementEvent, onInput, elementEvents, name }: NodeFrameProps, words = '', onWords?: (words: string) => void) {
  const key = frameBinding(widget.quality, widget.type);
  const quality = key === undefined ? undefined : widget.quality[key];
  const seen = quality && qualityLook(quality, key === undefined ? undefined : widget.reasons?.[key]);
  // What the board says once for all its parts is not framed and tagged on each: the frames would cover the last values, which are all there is to go by.
  const frameStyle = seen && !(notUpdating && quality === 'stale') ? QUALITY_FRAME_STYLE[seen] : undefined;
  // On the drawing itself, not the frame: the frame's edge, the tag on it and the ring of a state keep their colours.
  const held = seen === 'stale' || (notUpdating && quality === 'stale') ? HELD_STYLE : undefined;
  const look = state !== undefined ? looks?.[state] : undefined;
  const said = describeQuality(widget, { text: qualityText, now });
  const label = state !== undefined ? (said ? `${state} — ${said}` : state) : said;
  const badge = key === undefined || notUpdating ? undefined : badgeText(widget, key, qualityText, now);
  // What the adapter said about the headline value — the one the frame's quality is read from, else the first that said something.
  const note = metaLines(widget.meta?.[key ?? ''] ?? Object.values(widget.meta ?? {})[0]);
  const noted = note.length > 0 ? note.join('\n') : undefined;
  const element = elementNameOf(widget.type);
  const named = name?.trim() || undefined;

  return (
    <div
      className={look?.blink ? (look.outline ? 'ub-state-blink ub-state-blink--ring' : 'ub-state-blink') : undefined}
      style={{
        position: 'relative', width: '100%', height: '100%', ...PRINT_EXACT_STYLE, ...frameStyle,
        ...(look?.outline && { boxShadow: `0 0 0 3px ${drawingColor(look.outline, appearance ?? 'light', accent, skin?.palette)}` }),
        ...(look?.hidden && { visibility: 'hidden' as const }),
        // A part the board fades and the host points at is what the answer is about: it is seen.
        ...(((dimmed && !pointed) || faded) && { opacity: 0.35 }),
        ...(highlighted && { outline: `3px solid ${drawingColor('accent', appearance ?? 'light', accent)}`, outlineOffset: 2, ...(skin?.radius !== undefined && { borderRadius: skin.radius }) }),
        ...(pointed && pointedRing(appearance, accent)),
        ...(onActivate && { cursor: 'pointer' }),
      }}
      {...(onActivate && {
        role: 'button',
        ...(chosen !== undefined && { 'aria-pressed': chosen }),
        // A part with neither a caption nor words of its own — a widget, a script element's frame — is named by its id.
        'aria-label': named ?? (words || nodeId || (element !== undefined ? itemId : undefined)),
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
      {...(pointed && { 'data-pointed': '' })}
      {...(faded && { 'data-faded': '' })}
    >
      {element !== undefined ? (
        <ElementView definition={elements?.[element]} name={element} props={widget.props ?? {}} style={held} appearance={appearance} accent={accent} skin={skin} symbols={symbols} onEvent={onElementEvent} onValue={onInput && ((name, value) => onInput({ type: 'element', name, value }))} events={elementEvents} onWords={onActivate && named === undefined ? onWords : undefined} />
      ) : (
        // u-widgets takes one `spec` object with `widget` as the type discriminator alongside
        // `data`/`mapping`/`options` — `type` + `props` recombine into exactly that shape.
        <UWidget spec={withSkinFrame(onRowActivate ? withChoices(widget, choosesItem) : widget, skin)} {...((onInput || onRowActivate) && { onWidgetEvent: (event: CustomEvent) => {
          const input = onInput && inputOf(event.detail);
          if (input) onInput(input);
          const row = onRowActivate && itemOf(event.detail, chartItems(widget));
          if (row) onRowActivate(row);
        } })} style={{ ...WIDGET_FILL_STYLE, ...accentTokens(accent), ...skinTokens(skin), ...partTitles(widget), ...widget.tokens, ...held }} theme={appearance ?? 'light'} locale={locale} />
      )}
      {badge && quality && (
        <span aria-hidden="true" data-quality-badge="" style={{ ...BADGE_STYLE, ...QUALITY_BADGE_STYLE[quality] }}>
          {badge}
        </span>
      )}
      {pointed?.label && <PointedLabel label={pointed.label} appearance={appearance} />}
      {/* Kept off the frame and off `UWidget`: each widget renders a role of its own in its shadow root, and a `title` or a
          border's change carries no text for `aria-live` to observe. */}
      <span role="status" aria-live="polite" style={VISUALLY_HIDDEN_STYLE}>
        {label ?? ''}
      </span>
    </div>
  );
}
