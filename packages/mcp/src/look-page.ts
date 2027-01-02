/// <reference lib="dom" />
// Runs inside the page `look` draws (passed to Playwright's `page.evaluate`) — it reads the drawn board's DOM.

/** Elements that failed or were held back, and widgets whose content runs past their box — of the board drawn in
 *  `root` (the page, when left out: a host that draws the board beside other things gives the box it drew it in).
 *  An element drawing past its box is reported when it reaches more than `spillTolerancePx` past it (1 px — any spill
 *  an author can fix; a showcase that draws a few px of decoration over its edge on purpose can allow more). */
export function findProblems(
  placed: Array<{ id: string; path: string; attr: string }>,
  root: ParentNode = document,
  { spillTolerancePx = 1 }: { spillTolerancePx?: number } = {},
): Array<{ path?: string; message: string }> {
  // Everything this function uses is inside it: the page runs it from its source alone.
  /** The part of `part`'s box that is drawn: its box cut by every box inside the element that clips it — an ancestor
   *  whose `overflow` is not `visible`, on that axis. An absolutely positioned box is clipped only from its containing
   *  block up (a static ancestor's overflow does not cut it), a fixed one by none. Undefined when nothing is left —
   *  `verticalOnly` reads only how far down it is cut: a box wholly clipped sideways still has the height it would have. */
  function drawnRect(part: Element, verticalOnly = false): { left: number; right: number; top: number; bottom: number } | undefined {
    let { left, right, top, bottom } = part.getBoundingClientRect();
    let positioning = getComputedStyle(part).position;
    for (let a = part.parentElement; a; a = a.parentElement) {
      const style = getComputedStyle(a);
      const clips = positioning === 'fixed' ? false : positioning === 'absolute' ? style.position !== 'static' : true;
      if (clips) {
        const b = a.getBoundingClientRect();
        if (style.overflowX !== 'visible' && !verticalOnly) [left, right] = [Math.max(left, b.left), Math.min(right, b.right)];
        if (style.overflowY !== 'visible') [top, bottom] = [Math.max(top, b.top), Math.min(bottom, b.bottom)];
        // Past its containing block, the box goes where that block goes.
        if (positioning !== 'fixed') positioning = style.position;
      }
    }
    return (verticalOnly || right > left) && bottom > top ? { left, right, top, bottom } : undefined;
  }

  /** How far anything drawn inside `root` reaches past `host`'s box, in px (0 when it stays inside) — what is cut off
   *  inside the element is not drawn, so it does not count. */
  function spillOf(host: HTMLElement, root: ShadowRoot): number {
    const box = host.getBoundingClientRect();
    let spill = 0;
    for (const part of root.querySelectorAll('*')) {
      if (part instanceof HTMLStyleElement) continue;
      const own = part.getBoundingClientRect();
      if (own.width === 0 && own.height === 0) continue;
      const r = drawnRect(part);
      if (!r) continue;
      spill = Math.max(spill, box.left - r.left, r.right - box.right, box.top - r.top, r.bottom - box.bottom);
    }
    return spill;
  }

  /** How many texts inside `root` are cut short with an ellipsis — a line set to end in "…" when it does not fit (what the
   *  built-in markers do with a name or a note) that is wider than its box. The reader sees "Ex…"; nothing spills, so
   *  `spillOf` says nothing of it. */
  function cutShortIn(root: ShadowRoot): number {
    let cut = 0;
    for (const part of root.querySelectorAll('*')) {
      if (part instanceof HTMLStyleElement) continue;
      if (part.clientWidth > 2 && getComputedStyle(part).textOverflow === 'ellipsis' && part.scrollWidth > part.clientWidth + 1) cut += 1;
      if (part.shadowRoot) cut += cutShortIn(part.shadowRoot);
    }
    return cut;
  }

  /** How far down the boxes drawn inside `root` reach, shadow roots within it included — the bottom of the content.
   *  Boxes, not the scroll height: a line's text may reach a few px past its line box (a font's own height over a
   *  tight line height), which scrolls nothing and cuts nothing off. What a visually hidden box holds is not drawn. */
  function contentBottom(root: ShadowRoot | Element): number {
    let bottom = -Infinity;
    for (const part of root.children) {
      if (part instanceof HTMLStyleElement) continue;
      const r = part.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) bottom = Math.max(bottom, r.bottom);
      if (visuallyHidden(part)) continue;
      if (part.shadowRoot) bottom = Math.max(bottom, contentBottom(part.shadowRoot));
      bottom = Math.max(bottom, contentBottom(part));
    }
    return bottom;
  }

  /** Whether `box` is a pixel across and clips: it holds words for a screen reader (a chart's values as a table, a table's headers),
   *  which are not meant to be seen — so not cut off either. */
  function visuallyHidden(box: Element): boolean {
    const overflow = getComputedStyle(box).overflowY;
    if (overflow !== 'hidden' && overflow !== 'clip') return false;
    const r = box.getBoundingClientRect();
    return r.width > 0 && r.width <= 2 && r.height <= 2;
  }

  /** How far, in the widget's own px, the most cut-off box inside `root` (shadow roots within it included) loses to a
   *  box that clips it — 0 when nothing is cut. A card short of height shrinks the box its readings sit in and that box
   *  clips (`overflow: hidden`): the bar is there and cut, and the widget's own box holds what is left, so the reach of
   *  the content (`contentBottom`) says nothing of it. A box that scrolls (`auto` · `scroll`) is not cut — it is read; a
   *  few px, or a sliver of a box, is a line's own overhang, not a part gone. */
  function cutInside(root: ShadowRoot | Element, scale: number): number {
    let cut = 0;
    for (const part of root.querySelectorAll('*')) {
      if (part instanceof HTMLStyleElement) continue;
      const own = part.getBoundingClientRect();
      if (own.height > 0) {
        const drawn = drawnRect(part, true);
        const lost = own.height - (drawn ? drawn.bottom - drawn.top : 0);
        if (lost / scale >= 2 && lost >= own.height * 0.15 && clippedByHidden(part)) cut = Math.max(cut, lost / scale);
      }
      if (part.shadowRoot) cut = Math.max(cut, cutInside(part.shadowRoot, scale));
    }
    return cut;
  }

  /** Whether the nearest ancestor that cuts `part` on the vertical axis only clips (`hidden` · `clip`) — one that scrolls does not lose it. */
  function clippedByHidden(part: Element): boolean {
    for (let a = part.parentElement; a; a = a.parentElement) {
      const overflow = getComputedStyle(a).overflowY;
      if (overflow === 'hidden' || overflow === 'clip') {
        const box = a.getBoundingClientRect();
        return box.width > 2 && box.height > 2;
      }
      if (overflow === 'auto' || overflow === 'scroll') return false;
    }
    return false;
  }

  /** How many texts inside `root` (shadow roots within it included) are cut off at the side by a box that only clips
   *  (`hidden` · `clip`): the end of the line is gone and nothing says so. A line that ends in "…" is `cutShortIn`'s, one in
   *  a box that scrolls can be read, and a box a pixel across is a visually hidden one. `scale`: screen px per widget px. */
  function cutAtTheSide(root: ShadowRoot | Element, scale: number): number {
    let cut = 0;
    for (const part of root.querySelectorAll('*')) {
      if (part instanceof HTMLStyleElement) continue;
      if (part.shadowRoot) cut += cutAtTheSide(part.shadowRoot, scale);
      const texts = [...part.childNodes].filter(n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
      if (texts.length === 0) continue;
      const range = document.createRange();
      range.setStartBefore(texts[0]!);
      range.setEndAfter(texts[texts.length - 1]!);
      const text = range.getBoundingClientRect();
      if (text.width === 0) continue;
      let positioning = getComputedStyle(part).position;
      for (let a: Element | null = part; a; a = a.parentElement) {
        const style = getComputedStyle(a);
        if (positioning === 'fixed') break;
        if (a !== part) {
          if (positioning === 'absolute' && style.position === 'static') continue;
          positioning = style.position;
        }
        if (style.overflowX === 'visible') continue;
        const box = a.getBoundingClientRect();
        if (style.overflowX === 'auto' || style.overflowX === 'scroll' || style.textOverflow === 'ellipsis' || box.width <= 2) break;
        // Wholly outside is put away (a ticker's next line), not cut.
        if (text.left >= box.right || text.right <= box.left) break;
        if (Math.max(text.right - box.right, box.left - text.left) / scale >= 2) {
          cut += 1;
          break;
        }
      }
    }
    return cut;
  }

  /** Texts of an element that a box of its own cuts off without a sign (`hidden` · `clip`), by a quarter of the letters' height or at
   *  the side — an element's box clips what does not fit, so a line under the last that fits is simply gone. */
  function textsCutOff(root: ShadowRoot): string[] {
    const gone: string[] = [];
    for (const part of root.querySelectorAll('*')) {
      if (part instanceof HTMLStyleElement || part instanceof SVGElement) continue;
      for (const node of part.childNodes) {
        const words = (node.textContent ?? '').trim();
        if (node.nodeType !== Node.TEXT_NODE || words === '') continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        if (r.width === 0) continue;
        const [top, bottom] = [r.top + r.height * 0.2, r.bottom - r.height * 0.2];
        let positioning = getComputedStyle(part).position;
        for (let a: Element | null = part; a; a = a.parentElement) {
          const style = getComputedStyle(a);
          if (positioning === 'fixed') break;
          if (a !== part) {
            if (positioning === 'absolute' && style.position === 'static') continue;
            positioning = style.position;
          }
          if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
          const box = a.getBoundingClientRect();
          if (/auto|scroll/.test(style.overflowX + style.overflowY) || style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none' || box.width <= 2 || box.height <= 2) break;
          // One line of many laid side by side or one over another to be moved through (a ticker) is put away, not cut.
          if (r.left >= box.right || r.right <= box.left) break;
          const lost = Math.max(bottom - box.bottom, box.top - top);
          if (lost > (bottom - top) * 0.25 || Math.max(r.right - box.right, box.left - r.left) > 2) {
            gone.push(words.slice(0, 20));
            break;
          }
        }
      }
    }
    return gone;
  }

  /** What is written inside `root`, shadow roots within it included — a widget's own text sits a shadow root or two down. */
  function textIn(root: ShadowRoot | Element): string {
    let text = root.textContent ?? '';
    for (const part of root.querySelectorAll('*')) if (part.shadowRoot) text += ` ${textIn(part.shadowRoot)}`;
    return text;
  }

  const out: Array<{ path?: string; message: string }> = [];
  for (const { id, path, attr } of placed) {
    const frame = root.querySelector(`[${attr}="${CSS.escape(id)}"]`);
    if (!frame) continue;
    for (const notice of frame.querySelectorAll('[data-element-error],[data-element-notice]')) {
      out.push({ path, message: (notice.getAttribute('title') || notice.textContent || '').trim() });
    }
    const element = frame.querySelector('[data-element]') as HTMLElement | null;
    const spill = element?.shadowRoot ? spillOf(element, element.shadowRoot) : 0;
    if (spill > spillTolerancePx) out.push({ path, message: `its element draws up to ${Math.round(spill)} px past its box — over its neighbours; give the node more room or draw smaller` });
    const cut = element?.shadowRoot ? cutShortIn(element.shadowRoot) : 0;
    if (cut > 0) out.push({ path, message: `its element cuts ${cut === 1 ? 'a text' : `${cut} texts`} short with "…" — the box is too narrow for ${cut === 1 ? 'it' : 'them'}; give the node more width (its size) rather than a shorter text` });
    const gone = element?.shadowRoot ? textsCutOff(element.shadowRoot) : [];
    if (gone.length > 0) out.push({ path, message: `its element cuts off ${gone.slice(0, 3).map(t => `"${t}"`).join(', ')}${gone.length > 3 ? ` and ${gone.length - 3} more` : ''} — it does not fit; give the part more room, or draw less or smaller in it` });
    const widget = frame.querySelector('u-widget') as HTMLElement | null;
    // Every box the widget lays out — its title and what stands under it. The title alone always fits: read by itself, a
    // widget with a title never ran past anything.
    const drawn = widget?.shadowRoot ? [...widget.shadowRoot.children].filter(e => !(e instanceof HTMLStyleElement)) : [];
    for (const inner of (drawn.length > 0 ? drawn : widget ? [widget] : []) as HTMLElement[]) {
      // Across, what runs past is a line too long for the width — the scroll width says it. Down, it is rows, items
      // and charts — boxes; their bottom says it.
      const box = inner.getBoundingClientRect();
      // The boxes are measured on the screen, the widget's own height is not: a canvas drawn larger or smaller than its
      // size (scaled to its cell) scales one and not the other, so the content's reach is brought back to the widget's
      // own px before the two are compared.
      const scale = inner.offsetHeight > 0 && box.height > 0 ? box.height / inner.offsetHeight : 1;
      const height = Math.max(inner.clientHeight, Math.round((contentBottom(inner.shadowRoot ?? inner) - box.top) / scale));
      if (inner.scrollWidth > inner.clientWidth + 1 || height > inner.clientHeight + 1) {
        out.push({ path, message: `its content runs past its box (${inner.scrollWidth}×${height} in ${inner.clientWidth}×${inner.clientHeight}) — it scrolls or is cut off; give it more room` });
        break;
      } else {
        // What the widget cuts off inside itself, within a box that holds what is left.
        const cut = cutInside(inner.shadowRoot ?? inner, scale);
        if (cut > 0) out.push({ path, message: `its content is cut off inside the widget — up to ${Math.round(cut)} px of it sits past a box that clips it; give it more room` });
        const across = cut > 0 ? 0 : cutAtTheSide(inner.shadowRoot ?? inner, scale);
        if (across > 0) out.push({ path, message: `its widget cuts ${across === 1 ? 'a text' : `${across} texts`} off at the side — the box is too narrow for ${across === 1 ? 'it' : 'them'}; give the part more width` });
        if (cut > 0 || across > 0) break;
      }
    }
    const shortened = widget?.shadowRoot ? cutShortIn(widget.shadowRoot) : 0;
    if (shortened > 0) out.push({ path, message: `its widget cuts ${shortened === 1 ? 'a text' : `${shortened} texts`} short with "…" — the box is too narrow for ${shortened === 1 ? 'it' : 'them'}; give the part more width` });
    const text = widget?.shadowRoot?.textContent ?? '';
    if (/Invalid widget spec|잘못된 위젯 명세/i.test(text)) out.push({ path, message: 'the widget draws its "invalid spec" card — validate the board and read its advice' });
    // A value the widget could not make a text or a number of is drawn as what the language calls it: a read that answers an object, with
    // no valuePath or field that says where in it the value is. It is drawn live — nothing says it is wrong but the words on the part.
    const unvalued = (widget?.shadowRoot ? textIn(widget.shadowRoot) : '').match(/\[object Object\]|(?<![\p{L}\p{N}])(?:NaN|undefined|Infinity)(?![\p{L}\p{N}])/u)?.[0];
    if (unvalued !== undefined) out.push({ path, message: `its widget draws "${unvalued}" where a value goes — the data it shows is an object, or has no number, where the part shows a text or a number; name where in the answer the value is (a valuePath on the read, or the field it shows)` });
  }
  return out;
}

/**
 * How many of the placed parts have no element on the page at all — a part the viewer draws as a point on its canvas once a
 * view is crowded enough (a marker among hundreds) is not page content, so nothing here can measure it or read its quality: the
 * report says how many it could not look at rather than answering as if they were fine.
 */
export function countUnchecked(placed: Array<{ id: string; attr: string }>): number {
  const present = new Map<string, Set<string>>();
  let missing = 0;
  for (const { id, attr } of placed) {
    let ids = present.get(attr);
    if (!ids) {
      ids = new Set(Array.from(document.querySelectorAll(`[${attr}]`), element => element.getAttribute(attr) ?? ''));
      present.set(attr, ids);
    }
    if (!ids.has(id)) missing++;
  }
  return missing;
}

/** How many parts — nodes, grid items, connectors — show each quality short of live (`stale`, `disconnected`). */
// `void` in the type too: Playwright calls it with no argument (`page.evaluate(countQualityMarks)`).
export function countQualityMarks(root?: ParentNode | void): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const part of ((root as ParentNode | undefined) ?? document).querySelectorAll('[data-quality]')) {
    const quality = part.getAttribute('data-quality') || 'marked';
    counts[quality] = (counts[quality] ?? 0) + 1;
  }
  return counts;
}


/**
 * Text in the placed parts that reads poorly against what is actually drawn behind it — measured on the picture the
 * page was just taken as, so a panel painted on the canvas under a widget counts, not only CSS backgrounds. For each
 * run of text: its ink (computed colour) against the most common colour in its box on the picture; under 3:1 (WCAG
 * 1.4.11's floor, and well under 1.4.3's 4.5:1 for small text) it is reported — the worst run per part, at most `limit`.
 */
export async function findLowContrast(args: { picture: string; ratio: number; placed: Array<{ id: string; path: string; attr: string }>; limit: number }): Promise<Array<{ path: string; message: string }>> {
  // Everything this function uses is inside it: the page runs it from its source alone.
  const parse = (css: string): { ink: [number, number, number]; alpha: number } | undefined => {
    // What `color-mix()` computes to: `color(srgb 0.5 0.2 0 / 0.1)`, the channels from 0 to 1.
    const mixed = /^color\(srgb ([^)]*)\)$/.exec(css);
    if (mixed) {
      const [channels, alpha] = mixed[1]!.split('/');
      const [r, g, b] = channels!.trim().split(/\s+/).map(c => parseFloat(c) * 255 || 0);
      css = `rgba(${r}, ${g}, ${b}, ${alpha?.trim() ?? 1})`;
    }
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?/.exec(css);
    if (!m) return undefined;
    const alpha = m[4] === undefined ? 1 : parseFloat(m[4]) / (m[4].endsWith('%') ? 100 : 1);
    if (alpha === 0) return undefined; // transparent ink draws nothing
    return { ink: [Number(m[1]), Number(m[2]), Number(m[3])], alpha };
  };
  const luminance = ([r, g, b]: [number, number, number]) => {
    const c = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
  };
  const contrast = (a: [number, number, number], b: [number, number, number]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  const image = new Image();
  image.src = args.picture;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const bucket = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  /** The commonest colour in the text's box other than its own ink — the glyph's pixels are in the box too, and on a
   *  gradient (each step a colour of its own) a bold glyph's one ink can outnumber every one of them. A box of nothing
   *  but the ink is text on its own colour. */
  const behind = (rect: DOMRect, ink: [number, number, number]): [number, number, number] | undefined => {
    const x = Math.max(0, Math.floor(rect.left * args.ratio));
    const y = Math.max(0, Math.floor(rect.top * args.ratio));
    const w = Math.min(canvas.width - x, Math.ceil(rect.width * args.ratio));
    const h = Math.min(canvas.height - y, Math.ceil(rect.height * args.ratio));
    if (w <= 0 || h <= 0) return undefined;
    const data = ctx.getImageData(x, y, w, h).data;
    const own = bucket(...ink);
    const counts = new Map<number, number>();
    for (let i = 0; i < data.length; i += 4) {
      const key = bucket(data[i], data[i + 1], data[i + 2]);
      if (key !== own) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (counts.size === 0) return ink;
    const [key] = [...counts].sort((a, b) => b[1] - a[1])[0];
    return [((key >> 10) & 31) * 8 + 4, ((key >> 5) & 31) * 8 + 4, (key & 31) * 8 + 4];
  };
  /** Whether a text stands in a box of a pixel, its own or one around it that clips: words for assistive technology alone, such as a
   *  chart's values as a table, whose cells have a size of their own. */
  const forReaderOnly = (owner: Element): boolean => {
    for (let box: Element | null = owner; box; box = box.parentElement) {
      const { width, height } = box.getBoundingClientRect();
      if (width <= 1 && height <= 1 && (box === owner || ['hidden', 'clip'].includes(getComputedStyle(box).overflowY))) return true;
    }
    return false;
  };
  const texts = (root: Node, out: Text[]) => {
    for (const child of root.childNodes) {
      if (child.nodeType === Node.TEXT_NODE && (child.textContent ?? '').trim()) out.push(child as Text);
      if (child instanceof Element) {
        if (child.shadowRoot) texts(child.shadowRoot, out);
        texts(child, out);
      }
    }
    return out;
  };

  const found: Array<{ path: string; message: string; ratio: number }> = [];
  for (const { id, path, attr } of args.placed) {
    const frame = document.querySelector(`[${attr}="${CSS.escape(id)}"]`);
    if (!frame) continue;
    let worst: { ratio: number; text: string } | undefined;
    for (const node of texts(frame, [])) {
      // SVG text is painted with its fill; HTML text with its colour.
      const owner = node.parentElement;
      // Text inside a definition (a <symbol> drawn where a <use> points, <defs>, a pattern) is not where it is drawn;
      // hidden text is not drawn at all, nor is text kept in a box of a pixel for assistive technology alone.
      if (!owner || owner.closest('symbol, defs, pattern, marker, mask, clipPath') || !owner.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      if (forReaderOnly(owner)) continue;
      const read = owner ? parse(owner instanceof SVGElement ? getComputedStyle(owner).fill : getComputedStyle(owner).color) : undefined;
      if (!read) continue;
      const { ink, alpha } = read;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const paper = behind(rect, ink);
        if (!paper) continue;
        // A thin ink lets the paper through.
        const seen = ink.map((c, i) => c * alpha + paper[i]! * (1 - alpha)) as [number, number, number];
        const ratio = contrast(seen, paper);
        if (!worst || ratio < worst.ratio) worst = { ratio, text: (node.textContent ?? '').trim().slice(0, 30) };
      }
    }
    if (worst && worst.ratio < 3) found.push({ path, ratio: worst.ratio, message: `its text "${worst.text}" reads at ${worst.ratio.toFixed(1)}:1 against what is drawn behind it — under 3:1; change the ink or what lies behind (on a dark board, a light panel under a widget keeps the widget’s light ink)` });
  }
  return found.sort((a, b) => a.ratio - b.ratio).slice(0, args.limit).map(({ path, message }) => ({ path, message }));
}
