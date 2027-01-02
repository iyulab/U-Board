import { Scene, measureTextWidth } from '@canvas-kit/core';
import type { OverlaySummary, ViewerOverlayItem } from '@canvas-kit/viewer';
import '@iyulab/u-widgets';
// The chart entry (`@iyulab/u-widgets/charts`) is not loaded here: `NodeFrame` and the viewer load it when a board
// names a `chart.*` widget (`chart-entry.ts`), so a board without a chart does not fetch the chart engine.
import type { ResolvedCanvasView } from '../resolve-document.js';
import { sizedNodes } from '../node-size.js';
import { DEFAULT_QUALITY_TEXT, type QualityText } from '../quality-text.js';
import { mayLoadBackground } from './background-media.js';
import { skinBackground } from './background-skin.js';
import { decorationObjects } from './decoration-drawing.js';
import { BoardPart } from './node-frame.js';
import { captionObjects, connectorObjects, placeOnCanvas } from './connector-drawing.js';
import { connectorMark } from './connector-mark.js';
import { boardTheme } from './element-template.js';
import { markerPoint, markerSummary } from './marker-summary.js';
import { placeMarkerLabels, type LabelsLeft } from './marker-labels.js';
import { frameBinding, frameQuality } from '../quality-presentation.js';
import { elementListeners, type ElementPress } from '../triggers.js';
import { elementNameOf } from '../elements/element-type.js';
import type { PartInput } from '../board-input.js';

/** Widgets sit on the board — its background drawing, or the board's paper — not on the page around
 * it, so they take the board's palette (`appearance`, light by default) whatever the system or page
 * theme. A dark page still gets dark controls around a light board; the board reads like a drawing. */

export interface CanvasKitRenderOutput {
  scene: Scene;
  overlays: ViewerOverlayItem[];
  /** The board's background picture was left out: its address is outside the origins the host allowed
   * (`setMediaOrigins`). The board is drawn on an empty background. */
  backgroundBlocked?: boolean;
  /** The markers whose words there was no room for (`labelAt: "auto"`). */
  labelsLeft: LabelsLeft;
}

export interface ToCanvasKitOptions {
  /** Words for each node's connection-quality tooltip and announcement (English by default). */
  qualityText?: QualityText;
  /** The board is not updating and says so itself: its parts do not each say it again (default false). */
  notUpdating?: boolean;
  /** The time a stale value's age is measured to, in epoch milliseconds — `Date.now()` by default. */
  now?: number;
  /** The language the widgets speak (BCP 47) — the labels' `locale`. Left out, a widget follows the page's. */
  locale?: string;
  /** Whether a node left out because its list is empty is drawn all the same — an editor, where every part has to be there to
   *  be worked on. Default false. */
  showHidden?: boolean;
  /** The nodes a click does something on (`Triggers.activatable`), and what it does. */
  activatable?: ReadonlySet<string>;
  /** The nodes a click on one of whose rows does something on (`Triggers.rowActivatable`). */
  rowActivatable?: ReadonlySet<string>;
  onNodeActivate?: (node: string, row?: Readonly<Record<string, unknown>>) => void;
  /** An event a node's element raised. */
  onElementEvent?: (node: string, name: string, press?: ElementPress) => void;
  /** What a person typed into a node's part, or confirmed on it. */
  onInput?: (node: string, input: PartInput) => void;
}

/** A node's summary for the viewer's `summarizeOverlays` — a marker's; none for another part, which stays page content. */
function summaryOf(node: ResolvedCanvasView['nodes'][number], theme: Readonly<Record<string, string>>, at: OverlaySummary['at']): Pick<ViewerOverlayItem, 'summary'> {
  const key = frameBinding(node.widget.quality, node.widget.type);
  const summary = markerSummary(
    node.widget,
    theme,
    node.state !== undefined ? node.states?.looks?.[node.state] : undefined,
    frameQuality(node.widget.quality, node.widget.type),
    key === undefined ? undefined : node.widget.reasons?.[key]
  );
  return summary ? { summary: { ...summary, at } } : {};
}

/** Whether a node's widget is a script element — a frame that keeps its own state. */
function holdsState(type: string, elements: ResolvedCanvasView['elements']): boolean {
  const name = elementNameOf(type);
  return name !== undefined && elements?.[name]?.render === 'script';
}

/**
 * Translates a resolved View Document into canvas-kit primitives: a Scene holding the
 * background and connectors, and an overlay list for the Viewer to position in scene coordinates —
 * each node's widget, then each connector's display-only mark (`connectorMark`). This is the renderer half of the editor/renderer separation
 * (docs/principles.md) — it depends on canvas-kit and u-widgets so the document format itself
 * doesn't have to.
 */
export function toCanvasKit(doc: ResolvedCanvasView, { qualityText = DEFAULT_QUALITY_TEXT, notUpdating, now, locale, showHidden = false, activatable, rowActivatable, onNodeActivate, onElementEvent, onInput }: ToCanvasKitOptions = {}): CanvasKitRenderOutput {
  const scene = new Scene();
  const nodes = sizedNodes(doc).filter(node => showHidden || !node.hidden);
  // A link to a part that is not drawn would end in nothing.
  const left = new Set(doc.nodes.filter(node => node.hidden && !showHidden).map(node => node.id));
  const connectors = left.size === 0 ? doc.connectors : doc.connectors.filter(c => !left.has(c.fromNodeId) && !left.has(c.toNodeId));

  const { nodes: placed, left: labelsLeft } = placeMarkerLabels(nodes, { connectors, size: doc.size }, (text, fontSize, bold) =>
    measureTextWidth({ type: 'text', x: 0, y: 0, text, fontSize, ...(doc.skin?.font !== undefined && { fontFamily: doc.skin.font }) }) * (bold ? 1.08 : 1));

  const backgroundBlocked = !!doc.background.image && !mayLoadBackground(doc.background.image.src);
  if (doc.background.image && !backgroundBlocked) {
    scene.add({
      type: 'image',
      x: 0,
      y: 0,
      width: doc.background.image.width,
      height: doc.background.image.height,
      src: skinBackground(doc.background.image.src, doc.skin),
    });
  }

  for (const shape of doc.decorations ?? []) {
    for (const object of decorationObjects(shape, doc.appearance, doc.accent, doc.skin?.palette)) scene.add(object);
  }

  for (const object of connectorObjects(nodes, connectors, doc.appearance, {}, doc.accent, doc.skin?.palette)) scene.add(object);
  for (const object of captionObjects(nodes, doc.appearance)) scene.add(object);

  const at = now ?? Date.now();
  const theme = boardTheme(doc.appearance ?? 'light', doc.accent, doc.skin);
  const listened = onElementEvent ? elementListeners(doc.triggers) : undefined;
  // A marker's point stays where it is when it is all that is drawn of it.
  const pointAt = new Map(nodes.map(node => [node.id, markerPoint(node)]));
  const overlays: ViewerOverlayItem[] = placed.map(node => ({
    id: node.id,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    // A script element holds a frame with state of its own: it is not torn down when the view moves away from it.
    ...(holdsState(node.widget.type, doc.elements) && { cull: false }),
    // What it is drawn as, once too many are in view to keep each as page content (`summarizeParts`): a marker's point.
    ...summaryOf(node, theme, pointAt.get(node.id)),
    // A widget takes its node's box exactly — the box the author drew is the layout.
    content: <BoardPart widget={node.widget} appearance={doc.appearance} accent={doc.accent} skin={doc.skin} symbols={doc.symbols} qualityText={qualityText} notUpdating={notUpdating} now={at} locale={locale} elements={doc.elements} nodeId={node.id} state={node.state} looks={node.states?.looks} highlighted={node.highlighted} chosen={node.chosen} choosesItem={node.choosesItem} dimmed={node.dimmed} onActivate={onNodeActivate && activatable?.has(node.id) ? () => onNodeActivate(node.id) : undefined} onRowActivate={onNodeActivate && rowActivatable?.has(node.id) ? row => onNodeActivate(node.id, row) : undefined} onElementEvent={onElementEvent && ((name, press) => onElementEvent(node.id, name, press))} onInput={onInput && (input => onInput(node.id, input))} elementEvents={listened?.get(node.id)} name={node.caption} />,
  }));
  for (const mark of placeOnCanvas(nodes, connectors)) overlays.push(connectorMark(mark, qualityText, at));

  return { scene, overlays, labelsLeft, ...(backgroundBlocked && { backgroundBlocked }) };
}
