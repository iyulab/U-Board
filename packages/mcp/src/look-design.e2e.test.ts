import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Browser, Page } from 'playwright-core';
import type { ViewDocument } from '@iyulab/u-board/picture';
import { designInput, findDesignNotes } from './look-design.js';
import { findProblems } from './look-page.js';
import { launch } from './look.js';

// The measures of a picture's design, run on small hand-made pages in a real browser: sizes, boxes and edges exist nowhere else.

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await launch().catch(async () => (await import('playwright-core')).chromium.launch());
  page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
});
afterAll(async () => {
  await browser?.close();
});

/** A part's frame at a box, drawing `markup` as an element does — in a shadow root. */
const part = (id: string, [x, y, w, h]: number[], markup: string) =>
  `<div data-node-id="${id}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div data-element style="width:100%;height:100%"><template shadowrootmode="open">${markup}</template></div></div>`;
const card = (inner: string, padding = 24) => `<article style="box-sizing:border-box;height:100%;padding:${padding}px;background:#fff">${inner}</article>`;
const words = (size: number, text = 'Orders of the day') => `<p style="margin:0;font:${size}px/1.2 sans-serif">${text}</p>`;
const fill = (size = 18) => card(words(size, 'Orders of the day, by the hour and by the line').repeat(14));

const notes = (...parts: string[]) => notesOf(() => ({ element: 'tile' }), ...parts);
async function notesOf(kind: (id: string) => { element?: string }, ...parts: string[]): Promise<string[]> {
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#eee"><div class="ub-viewer__surface">${parts.join('')}</div></body></html>`);
  const ids = [...parts.join('').matchAll(/data-node-id="([^"]+)"/g)].map(m => m[1]!);
  return page.evaluate(findDesignNotes, { canvas: true, placed: ids.map(id => ({ id, name: id, attr: 'data-node-id', ...kind(id) })) });
}

const wall = (lead: string) => [part('lead', [48, 48, 740, 390], lead), part('b', [812, 48, 740, 390], fill()), part('c', [48, 462, 740, 390], fill()), part('d', [812, 462, 740, 390], fill())];

describe('findDesignNotes', () => {
  it('says nothing of a filled wall on one grid with a figure that leads', async () => {
    expect(await notes(...wall(card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(3))))).toEqual([]);
  });

  it('says when the colour a state is given never shows, because a more specific rule wins', async () => {
    const bed = (css: string) => part('bed', [48, 48, 740, 390], `<style>${css}</style><article class="tile busy">${words(180, '94.2 %')}${words(24, 'Orders of the day, by the hour and by the line').repeat(3)}</article>`);
    const rest = wall('').slice(1);
    const base = 'height:100%;box-sizing:border-box;padding:24px;background:#fff;color:#111';
    expect(await notes(bed(`article.tile{${base}}.busy{background:#111;color:#fff}`), ...rest)).toEqual([
      expect.stringMatching(/^"\.busy" never colours its ground — "article\.tile", more specific, wins \(element "tile"\)/),
    ]);
    expect(await notes(bed(`.tile{${base}}.busy{background:#111;color:#fff}`), ...rest)).toEqual([]);
    expect(await notes(bed(`article.tile{${base}}.tile.busy{background:#111;color:#fff}`), ...rest)).toEqual([]);
  });

  it('says how many markers have no room for a name, as the board counts them — and nothing when names stand alone', async () => {
    const counted = (points: number) => notes(...wall(card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(3))), `<p class="ub-labels-left" data-points="${points}" data-names="7"></p>`);
    expect(await counted(4)).toEqual([expect.stringMatching(/^4 markers have no room for a name and show a point alone/)]);
    expect(await counted(0)).toEqual([]);
  });

  it('says when no figure and no drawing leads', async () => {
    expect(await notes(...wall(fill()))).toEqual([expect.stringMatching(/^nothing leads: the largest type is 18 px/)]);
    expect(await notes(...wall('<svg viewBox="0 0 10 10" style="width:100%;height:100%"><circle cx="5" cy="5" r="4"/></svg>'))).toEqual([]);
  });

  it('says when three parts and more each stand in a card of the same colour, and not when one does or they are items of a list', async () => {
    const boxed = (id: string, box: [number, number, number, number], body: string, ground = '#fff') => part(id, box, `<div style="height:100%;box-sizing:border-box;padding:24px;border-radius:14px;background:${ground};color:#111">${body}</div>`);
    const rows = words(24, 'Orders of the day, by the hour and by the line').repeat(8);
    const board = (ids: string[], ground = '#fff') => [part('lead', [48, 48, 740, 390], card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(3))),
      boxed(ids[0]!, [812, 48, 740, 390], rows), boxed(ids[1]!, [48, 462, 740, 390], rows, ground), boxed(ids[2]!, [812, 462, 740, 390], rows, ground)];
    expect(await notes(...board(['trend', 'list', 'counts']))).toEqual([expect.stringMatching(/"trend", "list", "counts" each stand in a card of the same colour/)]);
    expect(await notes(...board(['trend', 'list', 'counts'], '#ffe08a'))).toEqual([]);
    expect(await notes(...board(['zones/a', 'zones/b', 'zones/c']))).toEqual([]);
  });

  it('does not take a drawing that words stand on for what leads', async () => {
    const under = part('ground', [48, 48, 1504, 804], '<svg viewBox="0 0 10 5" style="width:100%;height:100%"><rect width="10" height="5" fill="#cde"/></svg>');
    expect(await notes(under, ...wall(fill()))).toEqual(expect.arrayContaining([expect.stringMatching(/^nothing leads/)]));
  });

  it('names type too small to read, with where it is', async () => {
    expect(await notes(...wall(card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(2) + words(10, 'tiny'))))).toEqual([expect.stringMatching(/^a text is under 13 px \(down to 10 px, "tiny"; in lead\)/)]);
  });

  it('names a text pressed against the edge of its card, a part mostly empty and edges that nearly meet', async () => {
    const found = await notes(...wall(card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(3), 2)).slice(0, 2), part('c', [48, 462, 740, 390], card(words(18))), part('d', [820, 462, 732, 390], fill()));
    expect(found).toEqual([
      expect.stringContaining('px from the left edge of its card (element "tile")'),
      expect.stringMatching(/^mostly empty: what "c" \(\d+%\) holds/),
      expect.stringContaining('the left edges of "b" and "d" are 8 px apart'),
    ]);
  });

  it('says where a large area is left with nothing in it, and not where a box of the layout stands', async () => {
    const three = wall(card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(3))).slice(0, 3);
    expect(await notes(...three)).toEqual([expect.stringMatching(/^nothing stands in an area of \d+ × \d+ px at 8\d\d, 4\d\d/)]);
    const placed = ['lead', 'b', 'c'].map(id => ({ id, name: id, attr: 'data-node-id', element: 'tile' }));
    expect(await page.evaluate(findDesignNotes, { canvas: true, placed, shapes: [{ left: 812, top: 462, right: 1552, bottom: 852 }] })).toEqual([]);
  });

  it('does not call a row of a table empty for the height of its one line', async () => {
    const row = (id: string, y: number) => part(id, [48, y, 1504, 60], '<div style="height:100%;display:flex;justify-content:space-between;align-items:center;font:24px sans-serif;background:#fff;padding:0 20px;box-sizing:border-box"><b>10:15</b><b>on time</b></div>');
    expect((await notes(row('r1', 48), row('r2', 120), row('r3', 192))).filter(n => n.startsWith('mostly empty'))).toEqual([]);
  });

  it('says when title and labels leave a chart no height to draw in, and not of one with room or a line that fills its row', async () => {
    const chart = (height: number, plot: number) => `<script>customElements.get('plot-probe') ?? customElements.define('plot-probe', class extends HTMLElement { get plotArea() { return { height: Number(this.getAttribute('plot')) }; } })</script>${part('trend', [812, 48, 740, height], `<div style="height:100%;background:#fff"><plot-probe plot="${plot}" style="display:block;height:100%"></plot-probe></div>`)}`;
    const flat = async (height: number, plot: number) => (await notesOf(id => (id === 'trend' ? { chart: true } : { element: 'tile' }), wall(card(words(180, '94.2 %')))[0]!, chart(height, plot))).filter(n => n.includes('pressed flat'));
    expect(await flat(100, 28)).toEqual([expect.stringMatching(/^"trend" \(28 px\): a chart pressed flat/)]);
    expect(await flat(390, 300)).toEqual([]);
    expect(await flat(50, 44)).toEqual([]);
  });

  it('says when rows are under the edge of a box that scrolls', async () => {
    const list = `<div style="box-sizing:border-box;height:390px;padding:24px;overflow:auto;background:#fff">${words(24, 'Orders of the day, by the hour and by the line').repeat(14)}</div>`;
    const board = wall(card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(3)));
    expect(await notes(...board.slice(0, 3), part('d', [812, 462, 740, 390], list))).toEqual(expect.arrayContaining([expect.stringMatching(/^"d" \(\d+ px\) has rows under the edge/)]));
  });

  it('says when the letters of one text reach into another, and not when only their lines do', async () => {
    const lead = (height: number) => card(`<p style="margin:0;font:180px/${height} sans-serif">3,515</p>` + words(24, '6.2 % over last week, by the hour and by the line').repeat(3));
    expect(await notes(...wall(lead(0.72)))).toEqual([expect.stringMatching(/^one text is drawn over another: "3,515" and "6\.2 % over last week/)]);
    expect(await notes(...wall(lead(1)))).toEqual([]);
  });

  it('does not take a row scrolled out of sight for one drawn over the words under its list', async () => {
    const list = (overflow: string) => card(`<div style="height:300px;overflow:${overflow}">${words(40, 'Row of the list').repeat(12)}</div>${words(40, 'Pick one of the rows')}`);
    const over = async (overflow: string) => (await notes(...wall(list(overflow)))).filter(n => n.includes('drawn over another'));
    expect(await over('auto')).toEqual([]);
    expect(await over('visible')).toHaveLength(1);
  });

  it('names a built-in part stuck to the one above it, and not two that meet as one card or rows drawn close', async () => {
    const under = (y: number) => [...wall(card(words(180, '94.2 %') + words(24, 'Orders of the day, by the hour and by the line').repeat(3))).slice(0, 2), part('c', [48, y, 740, 852 - y], fill()), part('d', [812, 462, 740, 390], fill())];
    const stuck = async (y: number, element?: string) => (await notesOf(id => (id === 'c' && !element ? {} : { element: 'tile' }), ...under(y))).filter(n => n.includes(' px under '));
    expect(await stuck(442)).toEqual([expect.stringMatching(/^"c" stands 4 px under "lead"/)]);
    expect(await stuck(438)).toEqual([]);
    expect(await stuck(442, 'tile')).toEqual([]);
  });

  it('says a long number has no separators, and a picture leaves the sides blank', async () => {
    const found = await notes(part('a', [400, 48, 800, 804], card(words(200, '12480') + words(24, 'Orders of the day, by the hour and by the line').repeat(18))));
    expect(found).toEqual([expect.stringMatching(/^50% of the screen's width is blank/), expect.stringMatching(/^"12480"/)]);
  });
});

describe('designInput', () => {
  const board = (types: string[], rest: Record<string, unknown> = {}) => ({
    kind: 'canvas', background: {}, ...rest,
    nodes: types.map((type, i) => ({ id: `n${i}`, x: 0, y: 0, widget: { type, ...(type === 'chart.bar' && { props: { options: { valueAxisZero: false } } }) } })),
  }) as unknown as ViewDocument;

  it('knows a board of built-ins as they come, a bar cut at its foot and a picture with no colour behind it', () => {
    expect(designInput(board(['header', 'stat', 'stat', 'list', 'element:tile', 'chart.line'])).known).toEqual([expect.stringMatching(/^4 of the 5 parts beside charts and tables are built-ins/)]);
    expect(designInput(board(['element:a', 'chart.bar'])).known).toEqual([expect.stringMatching(/^the bars of "n1" do not start at zero/)]);
    const image = { background: { image: { src: 'https://x.example.com/a.png', width: 10, height: 10 } } };
    expect(designInput(board(['element:a'], image)).known).toEqual([expect.stringContaining('set skin.palette.backdrop')]);
    expect(designInput(board(['element:a'], { ...image, skin: { palette: { backdrop: '#123456' } } })).known).toEqual([]);
  });

  it('counts a part made per item once', () => {
    const doc = board(['element:mast', 'element:tile', 'stat', 'stat', 'stat']);
    (doc as { nodes: Array<{ id: string }> }).nodes.forEach((n, i) => { if (i >= 2) n.id = `rows/${i}`; });
    expect(designInput(doc).known).toEqual([]);
  });
});

describe('findProblems, of what an element cuts off itself', () => {
  it('names a line its own box clips, and not one that fits, scrolls or is put away', async () => {
    const box = (style: string, inner: string) => `<div style="height:60px;width:200px;${style}">${inner}</div>`;
    await page.setContent(`<!doctype html><body>${[
      part('cut', [0, 0, 200, 60], box('overflow:hidden', words(20, 'first') + words(20, 'second') + words(20, 'third'))),
      part('fits', [0, 100, 200, 60], box('overflow:hidden', words(20, 'first') + words(20, 'second'))),
      part('scrolls', [0, 200, 200, 60], box('overflow:auto', words(20).repeat(5))),
    ].join('')}</body>`);
    const at = (id: string) => ({ id, path: `/nodes/${id}`, attr: 'data-node-id' });
    expect(await page.evaluate(findProblems, [at('cut'), at('fits'), at('scrolls')])).toEqual([
      { path: '/nodes/cut', message: 'its element cuts off "third" — it does not fit; give the part more room, or draw less or smaller in it' },
    ]);
  });
});
