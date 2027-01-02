/// <reference lib="dom" />
import type { ViewDocument } from '@iyulab/u-board/picture';
import { placedAt } from '@iyulab/u-board/picture';

/** At most this many notes in one look — the few that change the picture most, in the order they are read. */
export const MAX_DESIGN_NOTES = 6;

/**
 * What keeps a sound board from being a well-made picture, as far as it can be measured on the drawn page: no figure that
 * leads, type too small to read across a room, a text pressed against the edge of its card, a part mostly empty, edges that miss
 * each other by a few px, a picture not filled, long numbers written without separators. Runs inside the page
 * (`page.evaluate`). None of it is a fault — a report with notes is still a board that works.
 */
export function findDesignNotes(args: { placed: Array<{ id: string; name: string; attr: string; element?: string; chart?: boolean }>; canvas: boolean; shapes?: Array<{ left: number; right: number; top: number; bottom: number }> }): string[] {
  // Everything this function uses is inside it: the page runs it from its source alone.
  type Box = { left: number; right: number; top: number; bottom: number };
  // Sizes are said for a screen 1600 px across, whatever size the picture is.
  const unit = window.innerWidth / 1600;
  const px = (v: number) => Math.round(v / unit);
  const texts: Array<{ text: string; size: number; box: Box; ink: Box; owner: Element; part?: string; element?: string }> = [];
  const pen = document.createElement('canvas').getContext('2d')!;
  const read = (root: Node, part?: string, element?: string) => {
    for (const child of root.childNodes) {
      if (child instanceof Element) {
        if (child instanceof HTMLStyleElement || child instanceof HTMLScriptElement || child.hasAttribute('data-quality-badge')) continue;
        if (child.shadowRoot) read(child.shadowRoot, part, element);
        read(child, part, element);
        continue;
      }
      const text = (child.textContent ?? '').trim();
      const owner = child.parentElement;
      if (child.nodeType !== Node.TEXT_NODE || !text || !owner) continue;
      if (owner.closest('symbol, defs, pattern, marker, mask, clipPath') || !owner.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const own = owner.getBoundingClientRect();
      if (own.width <= 2 || own.height <= 2) continue;
      const range = document.createRange();
      range.selectNodeContents(child);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      // The size as drawn: the computed one, times how much the canvas (or the drawing's own view box) scales it.
      let scale = 1;
      if (owner instanceof SVGGraphicsElement) scale = Math.abs(owner.getScreenCTM()?.d ?? 1);
      else {
        let box: Element | null = owner;
        while (box && !((box as HTMLElement).offsetHeight > 0)) box = box.parentElement;
        if (box) scale = box.getBoundingClientRect().height / (box as HTMLElement).offsetHeight;
      }
      // The letters, not the line's box: a font's own height is about a third more than its capitals.
      const pad = r.height * 0.2;
      // The ink itself, of a text on one line: how far its own letters reach over and under the line they stand on.
      const style = getComputedStyle(owner);
      pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const m = pen.measureText(text);
      const base = r.top + (r.height * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
      const ink = { left: r.left, right: r.right, top: base - m.actualBoundingBoxAscent * scale, bottom: base + m.actualBoundingBoxDescent * scale };
      // Letters scrolled or cut out of sight stand over nothing.
      for (let up: Element | null = owner; up; up = up.parentElement ?? (up.getRootNode() instanceof ShadowRoot ? (up.getRootNode() as ShadowRoot).host : null)) {
        const cut = getComputedStyle(up);
        if (up instanceof SVGElement || cut.display === 'inline' || (cut.overflowX === 'visible' && cut.overflowY === 'visible')) continue;
        const edge = up.getBoundingClientRect();
        if (cut.overflowY !== 'visible') { ink.top = Math.max(ink.top, edge.top); ink.bottom = Math.min(ink.bottom, edge.bottom); }
        if (cut.overflowX !== 'visible') { ink.left = Math.max(ink.left, edge.left); ink.right = Math.min(ink.right, edge.right); }
      }
      texts.push({ text, ink, size: parseFloat(style.fontSize) * scale, box: { left: r.left, right: r.right, top: r.top + pad, bottom: r.bottom - pad }, owner, part, element });
    }
  };

  const parts: Array<{ name: string; box: Box; frame: Element }> = [];
  for (const { id, name, attr, element } of args.placed) {
    const frame = document.querySelector(`[${attr}="${CSS.escape(id)}"]`);
    if (!frame) continue;
    const r = frame.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    parts.push({ name, box: r, frame });
    read(frame, name, element);
  }
  /** Words the layout itself draws (a title on the canvas): their size leads, and the room they take is not blank. */
  const heads: number[] = [];
  const headed: Box[] = [];
  const titles: Array<{ text: string; box: Box }> = [];
  for (const shape of document.querySelectorAll('.ub-viewer__surface text')) {
    if (shape instanceof SVGTextElement && !args.placed.some(p => shape.closest(`[${p.attr}]`))) {
      heads.push(parseFloat(getComputedStyle(shape).fontSize) * Math.abs(shape.getScreenCTM()?.d ?? 1));
      headed.push(shape.getBoundingClientRect());
      titles.push({ text: (shape.textContent ?? '').trim(), box: shape.getBoundingClientRect() });
    }
  }
  const notes: string[] = [];
  if (parts.length === 0 || texts.length === 0) return notes;

  const area = (b: Box) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
  const screen = window.innerWidth * window.innerHeight;
  /** What is drawn in a part besides its texts: pictures, and boxes painted inside it (a bar, a ring) — not the ground it all stands on. */
  const drawnIn = (root: Node, within: Box, out: Element[] = []): Element[] => {
    for (const child of root.childNodes) {
      if (!(child instanceof Element) || child.hasAttribute('data-quality-badge')) continue;
      if (child.shadowRoot) drawnIn(child.shadowRoot, within, out);
      const style = getComputedStyle(child);
      const painted = !/^(transparent|rgba\(.*,\s*0\)|color\(.*\/ 0\))$/.test(style.backgroundColor) || style.backgroundImage !== 'none' || parseFloat(style.borderTopWidth) > 0;
      if (/^(svg|canvas|img|iframe)$/i.test(child.tagName) || (painted && area(child.getBoundingClientRect()) < area(within) * 0.8)) out.push(child);
      else drawnIn(child, within, out);
    }
    return out;
  };

  /** The height a chart draws its values in, and its share of the chart: a canvas, so only the chart element can say. */
  const plotOf = (root: Node): { height: number; share: number } | undefined => {
    for (const child of root.childNodes) {
      if (!(child instanceof HTMLElement)) continue;
      const area = (child as HTMLElement & { plotArea?: { height: number } | null }).plotArea;
      if (area && child.offsetHeight > 0) return { height: (area.height * child.getBoundingClientRect().height) / child.offsetHeight, share: area.height / child.offsetHeight };
      const inside = (child.shadowRoot && plotOf(child.shadowRoot)) || plotOf(child);
      if (inside) return inside;
    }
    return undefined;
  };

  // ── a colour written and never drawn ──
  // A later rule that a more specific one beats wherever both hold: the state it colours looks like every other.
  const weight = (selector: string) => {
    const s = selector.replace(/::[\w-]+/g, ' x');
    return (s.match(/#[\w-]+/g)?.length ?? 0) * 10000 + (s.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g)?.length ?? 0) * 100 + (s.match(/(?:^|[\s>+~])[a-z][\w-]*/gi)?.length ?? 0);
  };
  const beaten = new Map<string, string>();
  for (const { frame, name } of parts) {
    const element = args.placed.find(p => p.name === name)?.element;
    if (!element) continue;
    const roots: ShadowRoot[] = [];
    const find = (root: Node) => { for (const child of root.childNodes) if (child instanceof Element) { if (child.shadowRoot) { roots.push(child.shadowRoot); find(child.shadowRoot); } find(child); } };
    find(frame);
    for (const root of roots) {
      const rules = [...root.styleSheets, ...root.adoptedStyleSheets].flatMap(sheet => [...sheet.cssRules]).filter(rule => rule instanceof CSSStyleRule)
        .flatMap(rule => rule.selectorText.split(/,(?![^(]*\))/).map(selector => ({ selector: selector.trim(), style: rule.style })));
      rules.forEach((rule, i) => {
        // `:is` and its like weigh what they hold, and a pseudo-element is no element to read: neither is judged here.
        if (beaten.has(`${element} ${rule.selector}`) || /[:(]/.test(rule.selector)) return;
        const hit = [...root.querySelectorAll(rule.selector)];
        if (hit.length === 0) return;
        for (const property of ['background-color', 'color', 'border-top-color'] as const) {
          const own = rule.style.getPropertyValue(property);
          if (!own || own === 'initial' || rule.style.getPropertyPriority(property)) continue;
          const over = rules.slice(0, i).filter(r => !/[:(]/.test(r.selector) && r.style.getPropertyValue(property) && r.style.getPropertyValue(property) !== own && weight(r.selector) > weight(rule.selector));
          const by = over.find(r => hit.every(e => e.matches(r.selector)));
          if (by) { beaten.set(`${element} ${rule.selector}`, `"${rule.selector}" never colours its ${property === 'color' ? 'text' : property === 'background-color' ? 'ground' : 'edge'} — "${by.selector}", more specific, wins (element "${element}")`); break; }
        }
      });
    }
  }
  if (beaten.size > 0) notes.push(`${[...beaten.values()].slice(0, 3).join('; ')}${beaten.size > 3 ? ` and ${beaten.size - 3} more` : ''} — what a state should look like is not drawn: write the base rule as one class (".tile", not "article.tile"), or the state's as both (".tile.busy")`);

  // ── a chart pressed flat ──
  // Title, legend and axis words keep their size however low the box is; what is left between them is where the values are drawn.
  // A line set in a row on purpose has no axis, and fills its box.
  const flat: string[] = [];
  for (const { name, frame } of parts) {
    if (!args.placed.some(p => p.name === name && p.chart)) continue;
    const plot = plotOf(frame);
    if (plot && plot.height / unit < 60 && plot.share < 0.7) flat.push(`"${name}" (${px(plot.height)} px)`);
  }
  if (flat.length > 0) notes.push(`${flat.slice(0, 6).join(', ')}: ${flat.length === 1 ? 'a chart' : 'charts'} pressed flat — that is the height left between title and axis to draw the values in, and nothing can be read off it; 100 px or more: a taller box, fewer charts, or a figure in its place`);

  // ── a line pressed flat by its axis ──
  // From zero, a value that moves by a few in a hundred is a straight line. Bars and areas are lengths and do start there.
  const level: string[] = [];
  const lineIn = (root: Node): { data?: unknown; mapping?: { y?: unknown }; options?: { valueAxisZero?: unknown; stack?: unknown } } | undefined => {
    for (const child of root.childNodes) {
      if (!(child instanceof Element)) continue;
      const spec = 'plotArea' in child ? (child as Element & { spec?: { widget?: string } | null }).spec : undefined;
      if (spec?.widget === 'chart.line') return spec as ReturnType<typeof lineIn>;
      const inside = (child.shadowRoot && lineIn(child.shadowRoot)) || lineIn(child);
      if (inside) return inside;
    }
    return undefined;
  };
  for (const { name, frame } of parts) {
    const line = args.placed.some(p => p.name === name && p.chart) ? lineIn(frame) : undefined;
    if (!line || !Array.isArray(line.data) || line.options?.valueAxisZero === false || line.options?.stack) continue;
    const fields = [line.mapping?.y].flat().filter((f): f is string => typeof f === 'string');
    const values = line.data.flatMap(row => fields.map(f => (row as Record<string, unknown> | null)?.[f])).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (values.length < 3) continue;
    const [low, high] = values.reduce(([l, h], v) => [Math.min(l, v), Math.max(h, v)], [Infinity, -Infinity]);
    // As far from zero on either side: below it, the axis reaches up to zero in the same way.
    const reach = Math.max(Math.abs(low), Math.abs(high));
    if (low * high > 0 && high > low && (high - low) / reach < 0.15) level.push(`"${name}" (${+low.toPrecision(4)} to ${+high.toPrecision(4)})`);
  }
  if (level.length > 0) notes.push(`${level.slice(0, 4).join(', ')}: ${level.length === 1 ? 'a line' : 'lines'} drawn nearly straight, for the axis starts at zero, far from the values — "valueAxisZero": false on the part spans what they do`);

  // ── rows nobody will scroll to ──
  // A board on a screen is looked at: what a table or a list keeps under its own edge is not seen.
  if (args.canvas) {
    const under: string[] = [];
    for (const { name, frame } of parts) {
      let most = 0;
      const scrolls = (root: Node) => {
        for (const child of root.childNodes) {
          if (!(child instanceof Element)) continue;
          if (child.shadowRoot) scrolls(child.shadowRoot);
          if (child instanceof HTMLElement && child.clientHeight > 0 && child.scrollHeight > child.clientHeight + 3 && /auto|scroll/.test(getComputedStyle(child).overflowY)) most = Math.max(most, (child.scrollHeight - child.clientHeight) * (child.getBoundingClientRect().height / child.offsetHeight));
          scrolls(child);
        }
      };
      scrolls(frame);
      if (px(most) >= 4) under.push(`"${name}" (${px(most)} px)`);
    }
    if (under.length > 0) notes.push(`${under.slice(0, 3).join(', ')} ${under.length === 1 ? 'has' : 'have'} rows under the edge that only scrolling shows, and nobody scrolls a screen on a wall — make it that much taller, or show fewer rows`);
  }

  // ── one text over another ──
  const over: string[] = [];
  for (let i = 0; i < texts.length && over.length < 3; i++) {
    const a = texts[i]!;
    if (!a.element || a.owner instanceof SVGElement) continue;
    for (let j = i + 1; j < texts.length; j++) {
      const b = texts[j]!;
      if (b.part !== a.part || b.owner instanceof SVGElement) continue;
      const deep = Math.min(a.ink.bottom, b.ink.bottom) - Math.max(a.ink.top, b.ink.top);
      const wide = Math.min(a.ink.right, b.ink.right) - Math.max(a.ink.left, b.ink.left);
      if (deep / unit >= 2 && wide / unit >= 4) { over.push(`"${a.text.slice(0, 20)}" and "${b.text.slice(0, 20)}" (element "${a.element}")`); break; }
    }
  }
  if (over.length > 0) notes.push(`one text is drawn over another: ${over.join('; ')} — a taller box, a smaller figure, or a line height of 1 or more`);

  // The markers that show a point alone, as the board counts them (`labelAt: "auto"`): the drawing looks tidy, and says nothing of them.
  const unsaid = [...document.querySelectorAll('.ub-labels-left')].reduce((sum, line) => sum + Number(line.getAttribute('data-points') ?? 0), 0);
  if (unsaid > 0) notes.push(`${unsaid} ${unsaid === 1 ? 'marker has' : 'markers have'} no room for a name and show${unsaid === 1 ? 's' : ''} a point alone — set them farther apart, split the plan over two boards, or read only those that matter ("where")`);

  // ── what leads ──
  // A large drawing of the board's own leads as a figure does.
  // One that other words stand on is a ground, not what leads.
  const ground = (e: Element) => {
    const b = e.getBoundingClientRect();
    return texts.filter(t => !e.contains(t.owner) && t.box.left >= b.left && t.box.right <= b.right && t.box.top >= b.top && t.box.bottom <= b.bottom).length >= 6;
  };
  const drawing = parts.some(p => args.placed.some(a => a.name === p.name && a.element !== undefined) && drawnIn(p.frame, p.box).some(e => /^(svg|canvas|img)$/i.test(e.tagName) && area(e.getBoundingClientRect()) > screen * 0.06 && !ground(e)));
  const letters = texts.flatMap(t => Array<number>(Math.min(40, t.text.length)).fill(t.size)).sort((a, b) => a - b);
  const body = letters[Math.floor(letters.length / 2)]!;
  const largest = Math.max(...texts.map(t => t.size), ...heads);
  if (!drawing && parts.length >= 4 && largest / unit < 90 && largest < body * 6) {
    notes.push(`nothing leads: the largest type is ${px(largest)} px and most of the text ${px(body)} px — decide what the viewer came for and draw that one thing at 100 px or more, or as one large drawing, the rest quieter`);
  }

  // ── everything in a box ──
  // Three parts and more, each in a card of the same colour: the boxes are then what is seen, not what they hold.
  // Parts made per item of a list are things, and count as none.
  const boxes = new Map<string, string[]>();
  for (const { name, box, frame } of parts) {
    if (name.includes('/') || area(box) < screen * 0.03) continue;
    const card = (root: Node): Element | undefined => {
      for (const child of root.childNodes) {
        if (!(child instanceof Element) || /^(svg|canvas|img)$/i.test(child.tagName)) continue;
        const style = getComputedStyle(child);
        const edged = parseFloat(style.borderTopLeftRadius) > 0 || parseFloat(style.borderLeftWidth) > 0 || style.boxShadow !== 'none';
        if (edged && !/^(transparent|rgba\(.*,\s*0\)|color\(.*\/ 0\))$/.test(style.backgroundColor) && area(child.getBoundingClientRect()) > area(box) * 0.8) return child;
        const inside = (child.shadowRoot && card(child.shadowRoot)) || card(child);
        if (inside) return inside;
      }
      return undefined;
    };
    const found = card(frame);
    if (!found) continue;
    const colour = getComputedStyle(found).backgroundColor;
    boxes.set(colour, [...(boxes.get(colour) ?? []), name]);
  }
  const boxed = [...boxes.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  if (boxed.length >= 3) {
    notes.push(`${boxed.slice(0, 5).map(n => `"${n}"`).join(', ')} each stand in a card of the same colour, so the cards are what is seen — set them straight on the ground (frame "none", no background) under one rule each, or together on one deep panel over the full height; keep a card for a thing`);
  }

  // ── type too small ──
  const small = texts.filter(t => t.size / unit < 12.5);
  if (small.length > 0) {
    const least = small.reduce((a, b) => (b.size < a.size ? b : a));
    const where = [...new Set(small.map(t => t.part).filter(Boolean))].slice(0, 4).join(', ');
    notes.push(`${small.length === 1 ? 'a text is' : `${small.length} texts are`} under 13 px (down to ${px(least.size)} px, "${least.text.slice(0, 20)}"; in ${where}) — too small to read from where a board hangs; 16 px or more, and fewer words where they do not fit`);
  }

  // ── a text against the edge of its card ──
  const tight = new Map<string, string>();
  for (const t of texts) {
    if (!t.element || tight.has(t.element)) continue;
    for (let a: Element | null = t.owner; a; a = a.parentElement) {
      const style = getComputedStyle(a);
      const edges = (['Top', 'Right', 'Bottom', 'Left'] as const).filter(side => style[`border${side}Style`] !== 'none' && parseFloat(style[`border${side}Width`]) > 0);
      const filled = !/^(transparent|rgba\(.*,\s*0\)|color\(.*\/ 0\))$/.test(style.backgroundColor) || style.backgroundImage !== 'none';
      if (!filled && edges.length < 4) continue;
      const box = a.getBoundingClientRect();
      // A pill, a badge or a table's row is meant to hold its text closely.
      if (box.height / unit < 56 || box.width / unit < 56) break;
      const near = ([['top', t.box.top - box.top], ['bottom', box.bottom - t.box.bottom], ['left', t.box.left - box.left], ['right', box.right - t.box.right]] as const)
        .filter(([, gap]) => gap / unit < 8 && gap / unit > -40);
      if (near.length > 0) tight.set(t.element, `"${t.text.slice(0, 20)}" stands ${Math.max(0, px(near[0]![1]))} px from the ${near[0]![0]} edge of its card (element "${t.element}")`);
      break;
    }
  }
  if (tight.size > 0) notes.push(`${[...tight.values()].slice(0, 3).join('; ')} — give it even padding on all four sides: a taller box, or less in it`);

  // ── parts mostly empty ──
  const hollow: string[] = [];
  for (const { name, box, frame } of parts) {
    if (area(box) < screen * 0.012) continue;
    const held: Box[] = [...texts.filter(t => t.part === name).map(t => t.box), ...drawnIn(frame, box).map(e => e.getBoundingClientRect())].filter(b => b.right > box.left && b.left < box.right && b.bottom > box.top && b.top < box.bottom);
    if (held.length === 0) continue;
    const reach = { left: Math.min(...held.map(b => b.left)), right: Math.max(...held.map(b => b.right)), top: Math.min(...held.map(b => b.top)), bottom: Math.max(...held.map(b => b.bottom)) };
    // A row, a strip: one line of text fills it from top to bottom, whatever the letters' height — only its width counts.
    const share = Math.min(1, (reach.right - reach.left) / (box.right - box.left)) * ((box.bottom - box.top) / unit < 96 ? 1 : Math.min(1, (reach.bottom - reach.top) / (box.bottom - box.top)));
    if (share < 0.35) hollow.push(`"${name}" (${Math.round(share * 100)}%)`);
  }
  if (hollow.length > 0) notes.push(`mostly empty: what ${hollow.slice(0, 4).join(', ')} hold${hollow.length === 1 ? 's' : ''} covers that much of the box — larger type, or a smaller box and the room to what matters`);

  // ── the picture filled ──
  if (args.canvas) {
    const all = [...parts.map(p => p.box), ...headed];
    const reach = { left: Math.min(...all.map(b => b.left)), right: Math.max(...all.map(b => b.right)), top: Math.min(...all.map(b => b.top)), bottom: Math.max(...all.map(b => b.bottom)) };
    const across = 1 - (reach.right - reach.left) / window.innerWidth;
    const down = 1 - (reach.bottom - reach.top) / window.innerHeight;
    if (across > 0.14) notes.push(`${Math.round(across * 100)}% of the screen's width is blank at the sides — the parts together are taller than a 16:9 screen; lay them out on 1600 × 900`);
    else if (down > 0.2) notes.push(`${Math.round(down * 100)}% of the screen's height is blank — the parts together are wider than a 16:9 screen; lay them out on 1600 × 900, down to the bottom margin`);

    // ── a large area nothing stands in ──
    // Read on a grid of cells: the largest rectangle inside the margins that no part, title or box of the layout reaches.
    const [columns, rows, margin] = [48, 27, 48 * unit];
    const cell = { w: window.innerWidth / columns, h: window.innerHeight / rows };
    const cover = [...all, ...(args.shapes ?? []).filter(b => area(b) < screen * 0.5)];
    const free = Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => {
      const [x, y] = [c * cell.w, r * cell.h];
      if (x < margin - 1 || y < margin - 1 || x + cell.w > window.innerWidth - margin + 1 || y + cell.h > window.innerHeight - margin + 1) return false;
      return !cover.some(b => b.left < x + cell.w - 1 && b.right > x + 1 && b.top < y + cell.h - 1 && b.bottom > y + 1);
    }));
    let widest = { cells: 0, x: 0, y: 0, w: 0, h: 0 };
    const heights = Array<number>(columns).fill(0);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) heights[c] = free[r]![c] ? heights[c]! + 1 : 0;
      for (let c = 0; c < columns; c++) {
        let lowest = Infinity;
        for (let e = c; e < columns && heights[e]! > 0; e++) {
          lowest = Math.min(lowest, heights[e]!);
          const w = e - c + 1;
          if (lowest >= 3 && w >= 3 && lowest * w > widest.cells) widest = { cells: lowest * w, x: c, y: r - lowest + 1, w, h: lowest };
        }
      }
    }
    if (across <= 0.14 && down <= 0.2 && widest.cells > columns * rows * 0.06) notes.push(`nothing stands in an area of ${px(widest.w * cell.w)} × ${px(widest.h * cell.h)} px at ${px(widest.x * cell.w)}, ${px(widest.y * cell.h)} — grow what is beside it, or move what matters there`);

    // ── a title stuck to what is above it ──
    const stem = (name: string) => name.split('/')[0];
    // Elements under one another may be the rows of one table, drawn close on purpose: only a built-in and a title are read here.
    const own = new Set(args.placed.filter(p => p.element !== undefined).map(p => p.name));
    const stuck: string[] = [];
    const above = [...parts.map(p => ({ what: `"${p.name}"`, stem: stem(p.name), box: p.box })), ...(args.shapes ?? []).filter(b => (b.bottom - b.top) / unit >= 40).map(box => ({ what: 'the box above it', stem: '', box }))];
    for (const low of [...titles.map(t => ({ what: `"${t.text.slice(0, 20)}"`, stem: undefined, box: t.box })), ...parts.filter(p => !own.has(p.name)).map(p => ({ what: `"${p.name}"`, stem: stem(p.name), box: p.box }))]) {
      const high = above.find(a => {
        if (a.stem === low.stem) return false;
        const gap = (low.box.top - a.box.bottom) / unit;
        const shared = Math.min(a.box.right, low.box.right) - Math.max(a.box.left, low.box.left);
        // Two parts that meet exactly are one card drawn in two.
        return gap < 7 && gap > (a.stem !== '' && low.stem !== undefined ? 1 : -8) && shared > Math.min(a.box.right - a.box.left, low.box.right - low.box.left) * 0.5;
      });
      if (high && stuck.length < 3) stuck.push(`${low.what} stands ${Math.max(0, px(low.box.top - high.box.bottom))} px under ${high.what}`);
    }
    if (stuck.length > 0) notes.push(`${stuck.join('; ')} — leave the same gap between all the parts, 20 px or more, and a title nearer to what it names than to what is above it`);

    // ── edges that miss each other ──
    const big = parts.filter(p => (p.box.right - p.box.left) / unit >= 160 && (p.box.bottom - p.box.top) / unit >= 40);
    const off: string[] = [];
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      for (let i = 0; i < big.length && off.length < 3; i++) {
        for (let j = i + 1; j < big.length && off.length < 3; j++) {
          const [a, b] = [big[i]!, big[j]!];
          const inside = (x: Box, y: Box) => x.left >= y.left - 1 && x.right <= y.right + 1 && x.top >= y.top - 1 && x.bottom <= y.bottom + 1;
          if (inside(a.box, b.box) || inside(b.box, a.box)) continue;
          // Side by side their tops and bottoms are read together, one over the other their sides.
          const beside = a.box.top < b.box.bottom && b.box.top < a.box.bottom;
          if (beside !== (side === 'top' || side === 'bottom')) continue;
          const miss = Math.abs(a.box[side] - b.box[side]) / unit;
          if (miss >= 2 && miss <= 14) off.push(`the ${side} edges of "${a.name}" and "${b.name}" are ${Math.round(miss)} px apart`);
        }
      }
    }
    if (off.length > 0) notes.push(`${off.join('; ')} — put them on one line`);
  }

  // ── long numbers ──
  const plain = texts.find(t => /^\d{5,}$/.test(t.text));
  if (plain) notes.push(`"${plain.text}" — if it is a quantity, write it with separators: {{n | grouped:0}} in an element, format "number" on a field`);
  return notes;
}

/** Whether a board of several parts is drawn with the built-ins as they come, but for charts and tables. */
function facelessNote(doc: ViewDocument): string | undefined {
  // A part made per item counts once: a board of one drawn tile and eleven built-ins is still a board of built-ins.
  const types = [...new Map(placedAt(doc).map(({ placed }) => [placed.id.split('/')[0], (placed as { widget?: { type?: string } }).widget?.type ?? ''])).values()];
  const face = types.filter(t => t !== '' && !/^(chart\.|table$)/.test(t));
  const plain = face.filter(t => !t.startsWith('element:'));
  if (face.length < 4 || plain.length * 2 <= face.length) return undefined;
  return `${plain.length} of the ${face.length} parts beside charts and tables are built-ins as they come, so the board has no face of its own — draw the masthead, the figure that leads and the tiles that repeat as elements`;
}

/** Bars drawn from a value other than zero: their lengths then compare nothing. */
function cutBarsNote(doc: ViewDocument): string | undefined {
  const cut = placedAt(doc).map(({ placed }) => placed).filter(placed => {
    const widget = (placed as { widget?: { type?: string } }).widget;
    return widget?.type === 'chart.bar' && JSON.stringify(widget).includes('"valueAxisZero":false');
  });
  return cut.length === 0 ? undefined : `the bars of "${cut[0]!.id}" do not start at zero, so their lengths say nothing — take valueAxisZero out, or draw a line`;
}

/** A background picture with no colour behind it: past the picture's edge the screen shows white. */
function backdropNote(doc: ViewDocument): string | undefined {
  if (doc.kind !== 'canvas' || !doc.background?.image || doc.skin?.palette?.backdrop) return undefined;
  return 'the background picture ends before the screen does and white shows around it — set skin.palette.backdrop to the picture’s own ground colour';
}

/** What `findDesignNotes` needs of a board (`shapes`: the boxes its layout draws, in px on the page), and what is known of its look
 *  without a page. */
export function designInput(doc: ViewDocument, shapes: Array<{ left: number; right: number; top: number; bottom: number }> = []): { known: string[]; args: Parameters<typeof findDesignNotes>[0] } {
  return {
    known: [facelessNote(doc), cutBarsNote(doc), backdropNote(doc)].filter(note => note !== undefined),
    args: {
      canvas: doc.kind === 'canvas',
      shapes,
      placed: placedAt(doc).map(({ placed, at }) => {
        const type = (placed as { widget?: { type?: string } }).widget?.type ?? '';
        return {
          id: placed.id, name: placed.id, attr: doc.kind === 'canvas' || at.includes('/canvas/') ? 'data-node-id' : 'data-item-id',
          ...(type.startsWith('chart.') && { chart: true }),
          ...(type.startsWith('element:') && { element: type.slice('element:'.length) }),
        };
      }),
    },
  };
}
