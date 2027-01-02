import { useEffect, useMemo, type CSSProperties } from 'react';
import { Viewer } from '@canvas-kit/viewer';
import type { ResolvedCanvasItem, ResolvedCanvasView, ResolvedGridView } from '../resolve-document.js';
import type { QualityText } from '../quality-text.js';
import { documentExtent, documentPadding } from '../viewer/document-extent.js';
import { useFittedView } from '../viewer/use-fitted-view.js';
import { ViewControls } from '../viewer/ViewControls.js';
import { useViewMenu } from '../viewer/ViewMenu.js';
import { DEFAULT_LABELS, type UBoardLabels } from '../labels.js';
import { VIEW_SCALE } from './pointing.js';
import { LabelsLeftLine } from './labels-left.js';
import { ScrolledCanvas } from './scrolled-canvas.js';
import { toCanvasKit } from './to-canvas-kit.js';
import type { PartInput } from '../board-input.js';
import type { ElementPress } from '../triggers.js';

/** A grid's canvas cell as a canvas board: its spatial layer, with what the board defines once. */
export function cellCanvasView(doc: ResolvedGridView, item: ResolvedCanvasItem): ResolvedCanvasView {
  const { appearance, accent, skin, elements, symbols, triggers } = doc;
  return { kind: 'canvas', ...item.canvas, appearance, accent, skin, elements, symbols, triggers };
}

/** The height a canvas cell's width calls for when it gives none of its own: the canvas's proportions, with the room
 *  a fit keeps clear around it. A canvas with nothing on it yet keeps a modest one. */
export function cellAspectRatio(view: ResolvedCanvasView): number {
  const extent = documentExtent(view);
  if (!extent || extent.width <= 0 || extent.height <= 0) return 2;
  const pad = documentPadding(view) * 2;
  return (extent.width + pad) / (extent.height + pad);
}

const CONTROLS_STYLE: CSSProperties = { position: 'absolute', top: 4, right: 4, zIndex: 1 };
// Over the foot of the cell: the canvas fills it, and a line of its own would change the cell's height with the values.
const LEFT_STYLE: CSSProperties = { position: 'absolute', left: 0, bottom: 0, pointerEvents: 'none' };
const CELL_STYLE: CSSProperties = { position: 'relative', height: '100%' };
// The cell is its frame: the viewer's own border would draw a second one inside it.
const VIEWER_STYLE = { position: 'absolute', inset: 0, '--ck-viewer-border': 'none' } as CSSProperties;

export interface CanvasCellProps {
  doc: ResolvedGridView;
  item: ResolvedCanvasItem;
  qualityText?: QualityText;
  notUpdating?: boolean;
  now: number;
  locale?: string;
  labels?: Pick<UBoardLabels, 'zoomIn' | 'zoomOut' | 'fitToView' | 'viewMenu' | 'canvasCell' | 'wheelZoomHint' | 'labelsLeftOut' | 'labelsNameOnly'>;
  activatable?: ReadonlySet<string>;
  rowActivatable?: ReadonlySet<string>;
  onNodeActivate?: (node: string, row?: Readonly<Record<string, unknown>>) => void;
  onElementEvent?: (node: string, name: string, press?: ElementPress) => void;
  onInput?: (node: string, input: PartInput) => void;
  /** Whether it has its view controls — the right-click menu and the `0` key —
   *  not where the cell is shown, not used: an editor's grid. Default true. */
  controls?: boolean;
  /** Whether it draws the zoom buttons. Default false. */
  buttons?: boolean;
}

/**
 * A grid's canvas cell, drawn as a canvas board is — fitted to its cell, and fitted again whenever the cell changes
 * size, until the viewer pans or zooms it. The grid around it scrolls, so the wheel here scrolls the page and zooms
 * only with Ctrl or ⌘ held; drag, the keys and the right-click menu work as on a canvas board. One that is scrolled (`scroll`) is
 * drawn as wide as its cell instead, and does not zoom (`ScrolledCanvas`).
 */
export function CanvasCell({ doc, item, qualityText, notUpdating, now, locale, labels = DEFAULT_LABELS, activatable, rowActivatable, onNodeActivate, onElementEvent, onInput, controls = true, buttons = false }: CanvasCellProps) {
  const view = useMemo(() => cellCanvasView(doc, item), [doc, item]);
  const drawn = useMemo(
    () => toCanvasKit(view, { qualityText, notUpdating, now, locale, activatable, rowActivatable, onNodeActivate, onElementEvent, onInput }),
    [view, qualityText, notUpdating, now, locale, activatable, rowActivatable, onNodeActivate, onElementEvent, onInput]
  );
  const fitted = useFittedView({ magnify: true });
  const { fitTo } = fitted;
  // Fitted again only when the area it covers changes — not when its values do.
  const extentKey = JSON.stringify(documentExtent(view));
  const extent = useMemo(() => JSON.parse(extentKey) as ReturnType<typeof documentExtent>, [extentKey]);
  const padding = documentPadding(view);
  useEffect(() => fitTo(extent, padding), [fitTo, extent, padding]);
  const fitView = useMemo(() => (extent ? () => fitTo(extent, padding) : undefined), [fitTo, extent, padding]);
  const viewMenu = useViewMenu({ enabled: controls && item.scroll === undefined, view: fitted, onFit: fitView, labels });

  if (item.scroll) {
    return (
      <div className="ub-grid__canvas" style={CELL_STYLE}>
        <ScrolledCanvas view={view} drawn={drawn} scroll={item.scroll} ariaLabel={labels.canvasCell} />
        <LabelsLeftLine left={drawn.labelsLeft} labels={labels} style={LEFT_STYLE} />
      </div>
    );
  }

  // The canvas fills its cell. Without a height of its own, an in-flow sizer in the canvas's proportions gives the cell
  // its height — the least it takes; a row made taller by its neighbours, or rows it spans, stretch it further.
  return (
    <div className="ub-grid__canvas" style={CELL_STYLE} {...viewMenu.props}>
      {item.height === undefined && <div aria-hidden="true" style={{ width: '100%', aspectRatio: cellAspectRatio(view) }} />}
      {controls && buttons && (
        <span className="ub-grid__canvas-controls" style={CONTROLS_STYLE}>
          <ViewControls view={fitted} onFit={fitView} labels={labels} />
        </span>
      )}
      <div style={{ ...VIEWER_STYLE, [VIEW_SCALE]: fitted.transform.scale } as CSSProperties}>
        <Viewer
          scene={drawn.scene}
          overlays={drawn.overlays}
          transform={fitted.transform}
          onTransformChange={fitted.onUserTransform}
          onViewportResize={fitted.onViewportResize}
          ariaLabel={labels.canvasCell}
          wheel="modified"
          wheelHint={labels.wheelZoomHint}
        />
      </div>
      <LabelsLeftLine left={drawn.labelsLeft} labels={labels} style={LEFT_STYLE} />
      {viewMenu.menu}
    </div>
  );
}
