import { describe, expect, it } from 'vitest';
import { placeMarkerLabels } from './marker-labels.js';

type Nodes = Parameters<typeof placeMarkerLabels>[0];
type Doc = Parameters<typeof placeMarkerLabels>[1];

const measure = (text: string) => text.length * 7;
const marker = (id: string, x: number, y: number, props: Record<string, unknown> = {}, quality?: string) =>
  ({ id, x: x - 10, y: y - 10, width: 20, height: 20, widget: { type: 'element:u-board-marker', props: { name: id, tone: 'ok', status: '', note: '', labelAt: 'auto', ...props }, quality: quality ? { status: quality } : {} } });
const place = (nodes: unknown[], doc: Partial<Doc> = {}) => {
  const placed = placeMarkerLabels(nodes as Nodes, { connectors: [], ...doc } as Doc, measure);
  const of = (id: string) => {
    const node = placed.nodes.find(n => n.id === id)!;
    const { side, say, words } = node.widget.props as Record<string, string>;
    return { side, say, words, box: { x: node.x, y: node.y, width: node.width, height: node.height } };
  };
  return { ...placed, of };
};
const grid = (across: number, down: number, dx: number, dy: number, props: (i: number) => Record<string, unknown> = () => ({})) =>
  Array.from({ length: across * down }, (_, i) => marker(`PUMP-${100 + i}`, 100 + (i % across) * dx, 100 + Math.floor(i / across) * dy, { status: 'Running', note: '41.5 bar', ...props(i) }));

describe('placeMarkerLabels', () => {
  it('gives back the same nodes when none asks for a side to be found', () => {
    const nodes = [marker('a', 50, 50, { labelAt: 'right' }), marker('b', 90, 50, { labelAt: '' })];
    const placed = place(nodes);
    expect(placed.nodes).toEqual(nodes);
    expect(placed.left).toEqual({ points: 0, names: 0 });
  });

  it('puts words on the side its links leave free, and keeps them off what stands beside it', () => {
    const linked = (b: [number, number]) => {
      const { of } = place([marker('a', 200, 200), marker('b', ...b)], { connectors: [{ id: 'l', fromNodeId: 'a', toNodeId: 'b' }] as unknown as Doc['connectors'] });
      return [of('a').side, of('b').side];
    };
    expect(linked([450, 200])).toEqual(['below', 'below']);
    expect(linked([200, 450])).toEqual(['right', 'below']);
    const card = { id: 'card', x: 100, y: 210, width: 200, height: 80, widget: { type: 'stat', props: {}, quality: {} } };
    expect(place([marker('a', 200, 200), card]).of('a').side).toBe('right');
    // a part markers stand on is the plan they are read over
    const plan = { id: 'plan', x: 0, y: 0, width: 400, height: 400, widget: { type: 'image', props: {}, quality: {} } };
    expect(place([plan, marker('a', 200, 200)]).of('a').side).toBe('below');
  });

  it('keeps words inside the canvas', () => {
    const { of } = place([marker('foot', 200, 390), marker('corner', 390, 200, { name: 'a long name here' })], { size: { width: 400, height: 400 } } as Partial<Doc>);
    expect(of('foot').side).toBe('right');
    expect(of('corner').side).toBe('left');
  });

  it('says in full what asks for attention before the names of the rest', () => {
    const { of } = place(grid(7, 7, 66, 40, i => (i === 24 ? { tone: 'alarm', status: 'Tripped' } : {})));
    expect(of('PUMP-124')).toMatchObject({ say: 'line', words: '' });
    expect(of('PUMP-117')).toMatchObject({ say: 'name', words: 'PUMP-117 · Running · 41.5 bar' });
  });

  it('asks for attention for a value that is not current, and for an alarm first of all', () => {
    // two points so close that one of them alone can speak on each side of the pair
    const pair = (a: Record<string, unknown>, b: Record<string, unknown>) => place([marker('aaaaaaaaaa', 200, 200, a), marker('bbbbbbbbbb', 204, 200, b)]).of;
    expect(pair({ tone: 'warn' }, { tone: 'alarm' })('bbbbbbbbbb').side).toBe('below');
    expect(pair({ tone: 'alarm' }, { tone: 'warn' })('aaaaaaaaaa').side).toBe('below');
    expect(pair({}, {})('bbbbbbbbbb').side).not.toBe('below');
    const { of } = place([marker('aaaaaaaaaa', 200, 200), marker('bbbbbbbbbb', 204, 200, {}, 'stale')]);
    expect(of('bbbbbbbbbb').side).toBe('below');
  });

  it('counts the points with no room for a name and the names that stand alone', () => {
    const crowded = place(grid(9, 9, 20, 20));
    const says = crowded.nodes.map(n => (n.widget.props as { say: string }).say);
    expect(crowded.left.points).toBe(says.filter(say => say === 'none').length);
    expect(crowded.left.names).toBe(says.filter(say => say === 'name').length);
    expect(crowded.left.points).toBeGreaterThan(0);
    expect(place(grid(3, 3, 200, 120)).left).toEqual({ points: 0, names: 0 });
  });

  it('draws no words over another’s words or point, and leaves every point where it was', () => {
    const nodes = grid(20, 16, 66, 40, i => (i % 23 === 0 ? { tone: 'warn', status: 'High' } : {}));
    const placed = place(nodes);
    const words = placed.nodes.map(n => {
      const { side, say } = n.widget.props as Record<string, string>;
      const at = nodes.find(m => m.id === n.id)!;
      const [x, y] = [at.x + 10, at.y + 10];
      expect(n.x <= x - 6 && n.x + n.width >= x + 6 && n.y <= y - 6 && n.y + n.height >= y + 6).toBe(true);
      if (say === 'none') return { id: n.id, x, y, box: undefined };
      const box = { x0: n.x, x1: n.x + n.width, y0: side === 'below' ? y + 12 : n.y, y1: side === 'above' ? y - 12 : n.y + n.height };
      if (side === 'right') box.x0 = x + 14;
      if (side === 'left') box.x1 = x - 14;
      return { id: n.id, x, y, box };
    });
    for (const a of words) for (const b of words) {
      if (a.id === b.id || !a.box) continue;
      expect(b.x + 7 > a.box.x0 && b.x - 7 < a.box.x1 && b.y + 7 > a.box.y0 && b.y - 7 < a.box.y1, `${a.id} over the point of ${b.id}`).toBe(false);
      if (b.box) expect(a.box.x0 < b.box.x1 && b.box.x0 < a.box.x1 && a.box.y0 < b.box.y1 && b.box.y0 < a.box.y1, `${a.id} over ${b.id}`).toBe(false);
    }
  });

  it('gives the same places for the same values, and holds them when a value grows by a digit', () => {
    const places = (note: string) => place(grid(8, 8, 90, 60, () => ({ note }))).nodes.map(n => (n.widget.props as { side: string }).side);
    expect(places('9.5 bar')).toEqual(places('9.5 bar'));
    expect(places('9.5 bar')).toEqual(places('10.5 bar'));
  });

  it('settles thousands of them in a blink', () => {
    const nodes = grid(80, 50, 66, 40, i => (i % 40 === 0 ? { tone: 'alarm' } : {}));
    place(nodes);
    const from = performance.now();
    place(nodes);
    const took = performance.now() - from;
    console.log(`4000 markers: ${Math.round(took)} ms`);
    expect(took).toBeLessThan(1000);
  });
});
