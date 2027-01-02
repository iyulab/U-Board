// Where the words of a canvas's `labelAt: "auto"` markers go, and how many of them there is room for. Settled each time values are drawn:
// what a marker says, and whether its state asks for attention, are known only then. The words grow with the drawing as the view is
// zoomed, so a place once found holds at every zoom.

import type { ConnectionQuality } from '../adapter.js';
import { elementNameOf } from '../elements/element-type.js';
import { frameQuality } from '../quality-presentation.js';
import type { BoxSize } from '../node-size.js';
import type { ResolvedCanvasView } from '../resolve-document.js';

type Side = 'below' | 'right' | 'above' | 'left';
const SIDES: readonly Side[] = ['below', 'right', 'above', 'left'];
/** How much a marker says: its lines under each other, all of it on one line, its name alone, or nothing but its point. */
type Say = 'all' | 'line' | 'name' | 'none';

/** What the drawing of a marker gives its words (`MARKER`): the height of a line, and how far from the point's middle they begin. */
const LINE = 15;
/** The sizes its name and status, and its note, are written in. */
const NAME = 12;
const NOTE = 10;
const OFFSET = 14;
const POINT = 7;
const SPACE = 6;
/** The widest the words of one marker are drawn, unless the board gave it a wider box; a longer name ends in an ellipsis. */
const WIDEST = 200;
/** What a marker that says nothing takes — a point is small to press. */
const BARE = 12;
/** How clear words stay of another marker's point: as far from it as they begin from their own, or they read as that one's. */
const CLEAR = OFFSET - 2 - POINT;
/** Widths are held to this step, so that a value that grows by a digit does not move the words around it. */
const STEP = 8;

interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Words left out for want of room: the markers that show a point alone, and those that show their name without the rest. */
export interface LabelsLeft { points: number; names: number }

type PlacedNode = ResolvedCanvasView['nodes'][number] & BoxSize;

/** The boxes taken so far, found by where they are — a board may hold thousands. */
class Taken {
  private cells = new Map<string, Array<Rect & { by: string }>>();
  private static readonly CELL = 96;
  private *keys(r: Rect) {
    for (let x = Math.floor(r.x0 / Taken.CELL); x <= Math.floor(r.x1 / Taken.CELL); x++)
      for (let y = Math.floor(r.y0 / Taken.CELL); y <= Math.floor(r.y1 / Taken.CELL); y++) yield `${x},${y}`;
  }
  add(by: string, rect: Rect) {
    const box = { ...rect, by };
    for (const key of this.keys(rect)) {
      const cell = this.cells.get(key);
      if (cell) cell.push(box);
      else this.cells.set(key, [box]);
    }
  }
  remove(by: string, rect: Rect) {
    for (const key of this.keys(rect)) {
      const cell = this.cells.get(key);
      if (cell) this.cells.set(key, cell.filter(box => box.by !== by));
    }
  }
  /** Whether a box meets none of those taken — a marker's own words aside. */
  free(by: string, r: Rect): boolean {
    for (const key of this.keys(r)) for (const box of this.cells.get(key) ?? []) if (box.by !== by && box.by !== `${by} point` && r.x0 < box.x1 && box.x0 < r.x1 && r.y0 < box.y1 && box.y0 < r.y1) return false;
    return true;
  }
}

const propsOf = (node: PlacedNode) => (node.widget.props ?? {}) as Record<string, unknown>;
const said = (node: PlacedNode, name: string) => (typeof propsOf(node)[name] === 'string' || typeof propsOf(node)[name] === 'number' ? String(propsOf(node)[name]) : '');
const centreOf = (node: PlacedNode) => ({ x: node.x + node.width / 2, y: node.y + node.height / 2 });

/** What is to be looked at first: an alarm, a warning, then what is watched or not current; the rest after them. */
function rankOf(tone: string, quality: ConnectionQuality | undefined): number {
  if (tone === 'alarm') return 0;
  if (tone === 'warn') return 1;
  if (tone === 'watch' || quality === 'stale' || quality === 'disconnected') return 2;
  return 3;
}

/** The sides of a marker, those none of its links leaves first. */
function sidesOf(node: PlacedNode, linked: ReadonlyMap<string, readonly { x: number; y: number }[]>): Side[] {
  const here = centreOf(node);
  const left = new Set((linked.get(node.id) ?? []).map((there): Side => {
    const [dx, dy] = [there.x - here.x, there.y - here.y];
    return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : dy >= 0 ? 'below' : 'above';
  }));
  // With a link on every side, the right — where a line of words covers least of them.
  if (left.size === 4) return ['right', 'below', 'above', 'left'];
  return [...SIDES.filter(side => !left.has(side)), ...SIDES.filter(side => left.has(side))];
}

/** The box a marker's words take on a side of its point. */
function boxAt(side: Side, { x, y }: { x: number; y: number }, width: number, height: number): Rect {
  if (side === 'right') return { x0: x + OFFSET, x1: x + OFFSET + width, y0: y - height / 2, y1: y + height / 2 };
  if (side === 'left') return { x0: x - OFFSET - width, x1: x - OFFSET, y0: y - height / 2, y1: y + height / 2 };
  const x0 = x - width / 2;
  return side === 'below' ? { x0, x1: x0 + width, y0: y + OFFSET - 2, y1: y + OFFSET - 2 + height } : { x0, x1: x0 + width, y0: y - OFFSET + 2 - height, y1: y - OFFSET + 2 };
}

/**
 * The markers of a canvas with the words of each in `labelAt: "auto"` put where there is room: on a side none of its links leaves, clear of
 * every other point, of what is drawn beside them and of each other's words, and inside the canvas.
 *
 * Where there is not room for all, what asks for attention is said first — an alarm, a warning, then what is watched or not current —
 * and in full if it can be; the rest then say their names, and more where room is left. One with no room keeps its point, and `left` counts it.
 * The same values always give the same places. Each comes back in the box its point and its words take; its point stays where it was, and a
 * link is drawn to the box the board gave it.
 */
export function placeMarkerLabels<N extends PlacedNode>(
  nodes: readonly N[],
  doc: Pick<ResolvedCanvasView, 'connectors' | 'size'>,
  measure: (text: string, size: number, bold: boolean) => number,
): { nodes: N[]; left: LabelsLeft } {
  const marks = nodes.filter(node => elementNameOf(node.widget.type) === 'u-board-marker');
  const auto = marks.filter(node => propsOf(node).labelAt === 'auto');
  const left: LabelsLeft = { points: 0, names: 0 };
  if (auto.length === 0) return { nodes: [...nodes], left };

  const byId = new Map(nodes.map(node => [node.id, node]));
  const linked = new Map<string, Array<{ x: number; y: number }>>();
  for (const { fromNodeId, toNodeId } of doc.connectors) {
    const [from, to] = [byId.get(fromNodeId), byId.get(toNodeId)];
    if (!from || !to) continue;
    linked.set(from.id, [...(linked.get(from.id) ?? []), centreOf(to)]);
    linked.set(to.id, [...(linked.get(to.id) ?? []), centreOf(from)]);
  }

  const width = (text: string, size: number, bold = false) => (text === '' ? 0 : measure(text, size, bold));
  const wordsOf = (node: N) => {
    const [name, status, note] = [width(said(node, 'name'), NAME, true), width(said(node, 'status'), NAME, true), width(said(node, 'note'), NOTE)];
    const lines = [name, status, note].filter(w => w > 0);
    const widest = Math.max(node.width, WIDEST);
    const held = (w: number) => Math.min(Math.ceil((w + 2) / STEP) * STEP, widest);
    const line = lines.reduce((sum, w) => sum + w, 0) + SPACE * Math.max(0, lines.length - 1);
    const forms: Array<{ say: Say; width: number; height: number }> = [{ say: 'all', width: held(Math.max(0, ...lines)), height: LINE * lines.length }];
    // On one line only where nothing of it would be cut: a value cut short reads as another value.
    if (lines.length > 1 && line + 2 <= widest) forms.push({ say: 'line', width: held(line), height: LINE });
    if (lines.length > 1 && name > 0) forms.push({ say: 'name', width: held(name), height: LINE });
    return lines.length === 0 ? [] : forms;
  };

  const taken = new Taken();
  const isMark = new Set(marks.map(node => node.id));
  for (const node of marks) {
    const { x, y } = centreOf(node);
    const side = propsOf(node).labelAt;
    // One with no side has its point and its words in its box; one with a side of its own has them there.
    if (side === '' || side === undefined) taken.add(node.id, { x0: node.x, y0: node.y, x1: node.x + node.width, y1: node.y + node.height });
    else taken.add(`${node.id} point`, { x0: x - POINT - CLEAR, y0: y - POINT - CLEAR, x1: x + POINT + CLEAR, y1: y + POINT + CLEAR });
    if (SIDES.includes(side as Side)) {
      const form = wordsOf(node)[0];
      if (form) taken.add(node.id, boxAt(side as Side, { x, y }, form.width, form.height));
    }
  }
  // A part that markers stand on is the ground they are read over (a plan); one beside them is not to be written over.
  const points = marks.map(centreOf);
  for (const node of nodes) {
    if (isMark.has(node.id)) continue;
    const box = { x0: node.x, y0: node.y, x1: node.x + node.width, y1: node.y + node.height };
    if (!points.some(({ x, y }) => x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1)) taken.add(node.id, box);
  }

  const inside = (r: Rect) => !doc.size || (r.x0 >= 0 && r.y0 >= 0 && r.x1 <= doc.size.width && r.y1 <= doc.size.height);
  const found = new Map<string, { side: Side; say: Say; rect: Rect }>();
  const all = auto.map(node => ({ node, at: centreOf(node), sides: sidesOf(node, linked), forms: wordsOf(node), rank: rankOf(said(node, 'tone'), frameQuality(node.widget.quality, node.widget.type)) }));
  type Mark = (typeof all)[number];
  const settle = ({ node, at }: Mark, choices: Mark['forms'], sides: readonly Side[]) => {
    const before = found.get(node.id);
    for (const form of choices) {
      if (before?.say === form.say) return;
      for (const side of sides) {
        const rect = boxAt(side, at, form.width, form.height);
        if (!inside(rect) || !taken.free(node.id, rect)) continue;
        if (before) taken.remove(node.id, before.rect);
        taken.add(node.id, rect);
        found.set(node.id, { side, say: form.say, rect });
        return;
      }
    }
  };
  for (const mark of all.filter(mark => mark.rank < 3).sort((a, b) => a.rank - b.rank)) settle(mark, mark.forms, mark.sides);
  // The rest: names before the rest of the words, so that one marker in full does not silence its neighbours — and more only on the
  // side its name already has, so that a row of them keeps its look.
  const rest = all.filter(mark => mark.rank === 3);
  for (const mark of rest) settle(mark, mark.forms.slice(-1), mark.sides);
  for (const mark of rest) {
    const place = found.get(mark.node.id);
    if (place) settle(mark, mark.forms, [place.side]);
  }

  const settled = new Map(all.map(({ node, at, forms }) => {
    const place = found.get(node.id);
    if (!place && forms.length > 0) left.points++;
    else if (place?.say === 'name') left.names++;
    const reach = place ? POINT : BARE;
    const box = { x0: Math.min(at.x - reach, place?.rect.x0 ?? at.x), y0: Math.min(at.y - reach, place?.rect.y0 ?? at.y), x1: Math.max(at.x + reach, place?.rect.x1 ?? at.x), y1: Math.max(at.y + reach, place?.rect.y1 ?? at.y) };
    // All it has to say, for the one who points at it, where not all of it is drawn.
    const words = place?.say === 'all' || place?.say === 'line' ? '' : [said(node, 'name'), said(node, 'status'), said(node, 'note')].filter(Boolean).join(' · ');
    return [node.id, {
      x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0,
      widget: { ...node.widget, props: { ...node.widget.props, labelAt: '', side: place?.side ?? '', say: place?.say ?? 'none', words } },
    }];
  }));
  return {
    nodes: nodes.map(node => (settled.has(node.id) ? { ...node, ...settled.get(node.id) } : node)),
    left,
  };
}
