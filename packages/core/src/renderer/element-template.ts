import type { BoardAppearance, ElementDefinition, SymbolDefinition, ViewSkin } from '../view-document.js';
import { symbolSheet, symbolsUsed } from '../elements/symbols.js';
import { formatValue, parseTemplate, type TemplateNode } from '../elements/template.js';
import { TEMPLATE_TAGS, attributeProblem, checkStyle, isResourceOrigin } from '../elements/markup-policy.js';
import { STATUS_PROP } from '../elements/classes.js';
import { PALETTE_TONES, TONES } from '../tones.js';
import { THEME_PALETTE } from '../theme-colors.js';
import { isFontStack, isSkinColor } from '../css-color.js';
import { numeralTokens } from '../numerals.js';

/**
 * The colours and type an element draws with, by the board's tone — the same values the prepared widgets use
 * (u-widgets' `--u-widget-*` tokens), so an element sits beside a widget as one board. They reach the element's
 * markup through its isolated root as inherited CSS custom properties: `fill: var(--u-widget-negative)`.
 */
export const ELEMENT_THEME: Record<BoardAppearance, Record<string, string>> = {
  light: {
    '--u-widget-bg': '#fff',
    '--u-widget-surface': '#f1f5f9',
    '--u-widget-text': '#1a1a2e',
    '--u-widget-text-secondary': '#5b6777',
    '--u-widget-border': '#e2e8f0',
    '--u-widget-primary': THEME_PALETTE.light.primary,
    '--u-widget-positive': THEME_PALETTE.light.positive,
    '--u-widget-negative': THEME_PALETTE.light.negative,
    '--u-widget-warning': THEME_PALETTE.light.warning,
    '--u-widget-font-family': 'system-ui, -apple-system, sans-serif',
    '--u-widget-font-mono': "ui-monospace, 'Cascadia Code', Consolas, monospace",
    ...toneTokens('light'),
  },
  dark: {
    '--u-widget-bg': '#1e1e2e',
    '--u-widget-surface': '#2a2a3e',
    '--u-widget-text': '#e2e8f0',
    '--u-widget-text-secondary': '#94a3b8',
    '--u-widget-border': '#374151',
    '--u-widget-primary': THEME_PALETTE.dark.primary,
    '--u-widget-positive': THEME_PALETTE.dark.positive,
    '--u-widget-negative': THEME_PALETTE.dark.negative,
    '--u-widget-warning': THEME_PALETTE.dark.warning,
    '--u-widget-font-family': 'system-ui, -apple-system, sans-serif',
    '--u-widget-font-mono': "ui-monospace, 'Cascadia Code', Consolas, monospace",
    ...toneTokens('dark'),
  },
};

/** The tones' colours as the widgets name them (`--u-widget-tone-ok` …) — `accent` follows the board's primary. */
function toneTokens(appearance: BoardAppearance): Record<string, string> {
  return Object.fromEntries(TONES.map(tone => [`--u-widget-tone-${tone}`, tone === 'accent' ? 'var(--u-widget-primary)' : THEME_PALETTE[appearance][tone]]));
}

/** Ink on an accent fill: the light one, or the dark one where the accent is light. */
const ON_ACCENT = { light: '#ffffff', dark: '#1a1a2e' };

/**
 * The theme tokens a board's `accent` replaces — the primary colour a widget fills and highlights with, the first
 * series colour, and the ink on a primary fill (light, or dark on a light accent) — for a widget's host or an
 * element's root. None when the board keeps the theme's (no accent, or `none`).
 */
export function accentTokens(accent: string | undefined): Record<string, string> {
  const colour = accent?.trim();
  if (!colour || colour.toLowerCase() === 'none') return {};
  return { '--u-widget-primary': colour, '--u-widget-chart-color-1': colour, '--u-widget-on-primary': inkOn(colour) };
}

/** The shadows a skin names, as the widgets' `--u-widget-shadow` takes them. */
const SKIN_SHADOW = { none: 'none', soft: '0 1px 3px rgb(0 0 0 / 14%)' } as const;

/**
 * The title above a widget: a strip in the ink on the paper (`band`), or the same strip that fits its words with its top corners
 * rounded (`tab`) — the tokens the widget library reads. `plain` (or none) leaves the title as it is.
 * `reset` — for one part that must be plain under a skin that is not — sets each token back to the widget's own value.
 */
export function titleTokens(titles: 'plain' | 'band' | 'tab' | undefined, reset = false): Record<string, string> {
  const out: Record<string, string> = {};
  if (titles === 'band' || titles === 'tab') {
    out['--u-widget-title-bg'] = 'var(--u-widget-text)';
    out['--u-widget-title-ink'] = 'var(--u-widget-bg)';
    out['--u-widget-title-pad'] = titles === 'band' ? '3px 10px' : '2px 14px';
    out['--u-widget-title-radius'] = titles === 'tab' ? '6px 6px 0 0' : reset ? 'initial' : '';
    out['--u-widget-title-display'] = titles === 'tab' ? 'inline-block' : reset ? 'initial' : '';
    out['--u-widget-title-width'] = titles === 'tab' ? 'max-content' : reset ? 'initial' : '';
    for (const key of Object.keys(out)) if (out[key] === '') delete out[key];
  } else if (titles === 'plain' && reset) {
    for (const key of ['bg', 'ink', 'pad', 'radius', 'display', 'width']) out[`--u-widget-title-${key}`] = 'initial';
  }
  return out;
}

/**
 * The tokens a board's `skin` sets — paper · ink · muted · rule as the widgets' background, text, secondary text and
 * border; the fonts, the corner radius and the shadow. For a widget's host
 * or an element's root, after the theme's and the accent's. None for a skin that names none of these.
 */
export function skinTokens(skin: ViewSkin | undefined): Record<string, string> {
  if (skin === undefined) return {};
  // These values land in the widgets' CSS, and a view document does not have to have been through `validateBoard`: a colour
  // that is not a colour (`url(…)` would load an image the board's media origins never allowed) and a font that is not a list
  // of names are left out, as if the skin had not named them.
  const colour = (value: unknown) => (isSkinColor(value) ? value : undefined);
  const font = (value: unknown) => (isFontStack(value) ? value : undefined);
  const paper = colour(skin.palette?.paper);
  const ink = colour(skin.palette?.ink);
  const muted = colour(skin.palette?.muted);
  const rule = colour(skin.palette?.rule);
  const sans = font(skin.font);
  const display = font(skin.display);
  const mono = font(skin.mono);
  const out: Record<string, string> = {};
  for (const tone of PALETTE_TONES) {
    const own = colour(skin.palette?.[tone]);
    if (own !== undefined) out[`--u-widget-tone-${tone}`] = own;
  }
  if (paper !== undefined) out['--u-widget-bg'] = paper;
  if (ink !== undefined) out['--u-widget-text'] = ink;
  if (muted !== undefined) out['--u-widget-text-secondary'] = muted;
  if (rule !== undefined) out['--u-widget-border'] = rule;
  // a surface (a gauge's track, a card's fill) is the paper a little toward the ink
  if (paper !== undefined && ink !== undefined) out['--u-widget-surface'] = `color-mix(in srgb, ${ink} 8%, ${paper})`;
  if (sans !== undefined) out['--u-widget-font-family'] = sans;
  if (display !== undefined) out['--u-widget-font-display'] = display;
  if (mono !== undefined) out['--u-widget-font-mono'] = mono;
  Object.assign(out, titleTokens(skin.titles));
  Object.assign(out, numeralTokens(skin.numerals, 'figure'));
  if (typeof skin.radius === 'number' && Number.isFinite(skin.radius) && skin.radius >= 0) out['--u-widget-radius'] = `${skin.radius}px`;
  if (skin.shadow === 'none' || skin.shadow === 'soft') out['--u-widget-shadow'] = SKIN_SHADOW[skin.shadow];
  else if (skin.shadow === 'hard') out['--u-widget-shadow'] = `3px 3px 0 ${rule ?? 'currentColor'}`;
  return out;
}

/** The board's whole theme for an element: its tone's tokens, with its accent in place of the primary colour and its skin on top. */
export function boardTheme(appearance: BoardAppearance, accent?: string, skin?: ViewSkin): Record<string, string> {
  return { ...ELEMENT_THEME[appearance], ...accentTokens(accent), ...skinTokens(skin) };
}

/** The ink that reads on a fill of `colour` — by its luminance where it is a hex or rgb() colour; the light ink
 *  otherwise (a name or hsl() is not read here). */
function inkOn(colour: string): string {
  const rgb = parseRgb(colour);
  if (!rgb) return ON_ACCENT.light;
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast with white is (1.05)/(L+0.05); with the dark ink (L ≈ 0.012) it is (L+0.05)/0.062 — the larger wins.
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.062 ? ON_ACCENT.light : ON_ACCENT.dark;
}

function parseRgb(colour: string): [number, number, number] | undefined {
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(colour);
  if (hex) {
    const digits = hex[1].length <= 4 ? [...hex[1]].map(d => d + d).join('') : hex[1];
    return [0, 2, 4].map(i => parseInt(digits.slice(i, i + 2), 16)) as [number, number, number];
  }
  const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/i.exec(colour);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : undefined;
}

/** What every element's root starts from: it fills its box, in the board's ink and type, and nothing spills out — and
 *  a size includes its padding and border (`border-box`), so `height: 100%` with padding still fits the box. The region
 *  chosen is ringed unless the element's own CSS says otherwise. */
const BASE_CSS =
  ':host{display:block;width:100%;height:100%;overflow:hidden;color:var(--u-widget-text);font-family:var(--u-widget-font-family)}' +
  '*,*::before,*::after{box-sizing:border-box}' +
  ':where([data-ub-chosen]){outline:2px solid var(--u-widget-primary);outline-offset:-2px}';

/** Fills a template's values from `props`, every value escaped. A name is looked up in the innermost section's item
 *  first, then outwards; a value that is not text, a number or a boolean shows as nothing. */
export function fillTemplate(nodes: readonly TemplateNode[], props: unknown, marksItems = false): string {
  return fill(nodes, [props], marksItems);
}

/** Around what a list's item draws, while it is markup: the status the item is in (`markStatuses`). */
const ITEM_MARK = 'status:';

function fill(nodes: readonly TemplateNode[], stack: unknown[], marksItems: boolean): string {
  let out = '';
  for (const node of nodes) {
    if (node.kind === 'text') out += node.text;
    else if (node.kind === 'value') out += escapeHtml(display(formatValue(lookup(stack, node.path), node)));
    else {
      const value = lookup(stack, node.path);
      const empty = value === undefined || value === null || value === false || value === '' || (Array.isArray(value) && value.length === 0);
      if (node.inverted) {
        if (empty) out += fill(node.children, stack, marksItems && !insideTag(out));
      } else if (!empty) {
        const items = Array.isArray(value) ? value : [value];
        const marks = marksItems && !insideTag(out);
        for (const item of items) {
          const status = marks && Array.isArray(value) && isRecord(item) ? item[STATUS_PROP] : undefined;
          const drawn = fill(node.children, [...stack, item], marks);
          out += typeof status === 'string' ? `<!--${ITEM_MARK}${encodeURIComponent(status)}-->${drawn}<!--${ITEM_MARK}-->` : drawn;
        }
      }
    }
  }
  return out;
}

/** Whether markup written so far stops inside a tag — a section there fills an attribute, not content. */
function insideTag(markup: string): boolean {
  return markup.lastIndexOf('<') > markup.lastIndexOf('>');
}

/**
 * Marks every element drawn with the status it stands in — its item's where a list's items have one, else the part's — and takes the marks of the
 * items out. On every element, and not only the outermost, so that the nearest status is the one a rule finds.
 */
function markStatuses(root: ParentNode & Node, status: string | undefined): void {
  let current = status;
  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === 8 /* a comment */ && node.nodeValue?.startsWith(ITEM_MARK)) {
      const named = decodeURIComponent(node.nodeValue.slice(ITEM_MARK.length));
      current = named === '' ? status : named;
      node.parentNode!.removeChild(node);
    } else if (node.nodeType === 1) {
      if (current !== undefined) (node as Element).setAttribute('data-ub-status', current);
      markStatuses(node as Element, current);
    }
  }
}

function lookup(stack: unknown[], path: string): unknown {
  if (path === '.') return stack[stack.length - 1];
  const [head, ...rest] = path.split('.');
  for (let i = stack.length - 1; i >= 0; i--) {
    const scope = stack[i];
    if (isRecord(scope) && head in scope) return rest.reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), scope[head]);
  }
  return undefined;
}

function display(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
}

/** The origins an element's resources may come from: those it declares and the host allows — none, unless the host says so. */
function reachable(definition: ElementDefinition, allowedOrigins: readonly string[]): string[] {
  return (definition.resources ?? []).filter(origin => isResourceOrigin(origin) && allowedOrigins.includes(origin));
}

/** The CSS of a template element's isolated root: the base every element stands on, that of its class words (`classCss`), then its own where the markup policy takes it. */
export function templateElementStyle(definition: ElementDefinition, allowedOrigins: readonly string[] = [], classes = ''): string {
  return BASE_CSS + classes + (definition.style && checkStyle(definition.style, reachable(definition, allowedOrigins)).length === 0 ? definition.style : '');
}

/**
 * A template element's markup drawn with `props`, ready to put in the element's isolated root.
 * The markup is parsed inert (nothing in it runs or loads while it is read) and then held to the markup policy
 * again, with every value filled in — a tag or attribute the policy refuses is dropped, so a document that never
 * met the validator draws nothing it should not, and a value cannot bring in what its template did not (a URL off
 * the declared origins, CSS that loads one).
 */
export function renderTemplateElement(
  definition: ElementDefinition,
  props: unknown,
  owner: Document,
  allowedOrigins: readonly string[] = [],
  symbols?: Readonly<Record<string, SymbolDefinition>>
): DocumentFragment {
  const fragment = owner.createDocumentFragment();
  const resources = reachable(definition, allowedOrigins);
  const parsed = parseTemplate(definition.template ?? '');
  if (!parsed.ok) return fragment;
  const inert = owner.createElement('template');
  const filled = fillTemplate(parsed.nodes, props, definition.statuses !== undefined);
  // The board's symbols this markup places — chosen by a value, maybe — defined ahead of it in its own root, and held
  // to the same policy.
  const used = symbolsUsed(filled, symbols);
  inert.innerHTML = (used.length > 0 ? symbolSheet(used, symbols!) : '') + filled;
  keepToPolicy(inert.content, resources);
  if (definition.statuses !== undefined) {
    const status = isRecord(props) ? props[STATUS_PROP] : undefined;
    markStatuses(inert.content, typeof status === 'string' && status !== '' ? status : undefined);
  }
  // A page's content security policy may refuse a `style` attribute that came with markup; the same declarations set
  // on the element's style are let through. Taken off before the markup joins the page, so nothing is refused either.
  const styled = Array.from(inert.content.querySelectorAll('[style]'), element => {
    const css = element.getAttribute('style')!;
    element.removeAttribute('style');
    return [element as HTMLElement | SVGElement, css] as const;
  });
  fragment.append(inert.content);
  for (const [element, css] of styled) element.style.cssText = css;
  return fragment;
}

function keepToPolicy(root: DocumentFragment, resources: readonly string[]): void {
  for (const element of root.querySelectorAll('*')) { // a static list: removing an element does not change it
    if (!root.contains(element)) continue; // inside one already dropped
    const tag = element.localName.toLowerCase();
    if (!TEMPLATE_TAGS.has(tag)) {
      element.remove();
      continue;
    }
    // A copy: `attributes` is live, and removing one while reading it would skip the next.
    for (const attribute of Array.from(element.attributes)) {
      if (attributeProblem(tag, attribute.name, attribute.value, resources)) element.removeAttributeNode(attribute);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
