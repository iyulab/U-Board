// The CSS of a template's class words: the utility vocabulary (Tailwind's), its colours and type the board's skin and statuses. Loads the
// compiler, so it is imported only when a board draws an element that uses such words.

import { createGenerator, toEscapedSelector, type UnoGenerator, type Variant } from '@unocss/core';
import { presetWind3, type Theme } from '@unocss/preset-wind3';
import { checkStyle } from './markup-policy.js';
import { expandLook, namedStatus, toneWord, utilityWords, type Looks } from './classes.js';
import type { Emphasis, Tone } from '../tones.js';

/** The statuses an element may be in, by name: the tone each is drawn in, and its emphasis. */
export type StatusLooks = Readonly<Record<string, { tone: Tone; emphasis?: Emphasis }>>;

export interface ClassContext {
  looks?: Looks;
  statuses?: StatusLooks;
}

/** The colours by the names a skin gives them. */
const SKIN_COLOURS: Record<string, string> = {
  ink: '--u-widget-text',
  paper: '--u-widget-bg',
  muted: '--u-widget-text-secondary',
  rule: '--u-widget-border',
  surface: '--u-widget-surface',
  accent: '--u-widget-primary',
  tone: '--tone',
};
export const CLASS_COLOURS: readonly string[] = Object.keys(SKIN_COLOURS);

/** A colour held in a variable, with the opacity a word gives it (`bg-tone/10`) — which a plain `var()` would lose without a word. */
const colour = (variable: string) => `color-mix(in srgb, var(${variable}) calc(%alpha * 100%), transparent)`;

/** What the vocabulary counts on: a border is drawn when a width is given, and headings, lists and drawings start from nothing. */
const RESET =
  '*,::before,::after{border-width:0;border-style:solid;border-color:var(--u-widget-border)}' +
  'h1,h2,h3,h4,h5,h6,p,dl,dd,ol,ul,figure,blockquote{margin:0;padding:0;font-size:inherit;font-weight:inherit;list-style:none}' +
  'table{border-collapse:collapse}svg,img{display:block}';

const generators = new Map<string, Promise<UnoGenerator<Theme>>>();

function generatorFor({ looks = {}, statuses = {} }: ClassContext): Promise<UnoGenerator<Theme>> {
  const key = JSON.stringify([looks, statuses]);
  let made = generators.get(key);
  if (made) return made;
  if (generators.size > 20) generators.clear();
  const names = Object.keys(statuses).sort((a, b) => b.length - a.length);
  // `stale:line-through` — for the elements in that status only. Every element drawn is marked with the status it is in (`element-template.ts`).
  const forStatus: Variant<Theme> = {
    name: 'status',
    match: word => {
      const name = names.find(n => word.startsWith(`${n}:`));
      return name === undefined ? word : { matcher: word.slice(name.length + 1), selector: s => `[data-ub-status=${JSON.stringify(name)}]${s}` };
    },
  };
  const colours: Record<string, string> = { transparent: 'transparent', current: 'currentColor', inherit: 'inherit', white: '#ffffff', black: '#000000' };
  for (const [name, { tone }] of Object.entries(statuses)) colours[name] = colour(`--u-widget-tone-${tone}`);
  for (const [name, variable] of Object.entries(SKIN_COLOURS)) colours[name] = colour(variable);
  made = createGenerator<Theme>({
    presets: [presetWind3({ preflight: 'on-demand' })],
    shortcuts: Object.fromEntries(Object.keys(looks).map(name => [name, expandLook(name, looks).join(' ')])),
    variants: [forStatus],
    extendTheme: theme => ({
      ...theme,
      // The skin's colours in place of the vocabulary's own palette; a board has no window to be as wide as.
      colors: colours,
      breakpoints: {},
      fontFamily: {
        ...theme.fontFamily,
        sans: 'var(--u-widget-font-family)',
        mono: 'var(--u-widget-font-mono)',
        display: 'var(--u-widget-font-display,var(--u-widget-font-family))',
      },
      borderRadius: { ...theme.borderRadius, DEFAULT: 'var(--u-widget-radius,4px)' },
    }),
    // A size in `rem` would follow the page a board is shown in.
    postprocess: util => {
      for (const entry of util.entries) {
        // `bg-[repeating-linear-gradient(…)]` is a picture, which the vocabulary takes for a colour.
        if (entry[0] === 'background-color' && /gradient\(/.test(String(entry[1]))) entry[0] = 'background-image';
        if (typeof entry[1] === 'string') entry[1] = entry[1].replace(/(-?[\d.]+)rem\b/g, (_, n: string) => `${Number(n) * 16}px`);
      }
    },
  });
  generators.set(key, made);
  return made;
}

const blinking = (frames: string) => `animation:${frames} 1.2s steps(2,jump-none) infinite`;

/** How a status's emphasis is drawn on what the element colours with its tone: words, fills and lines. */
const EMPHASIS: Record<Emphasis, { text?: string; fill?: string; line?: string }> = {
  strike: { text: 'text-decoration:line-through' },
  hatch: {
    text: 'text-decoration:underline dotted;text-underline-offset:.2em',
    fill: 'background-image:repeating-linear-gradient(135deg,var(--u-widget-bg) 0 2px,transparent 2px 7px)',
    line: 'border-style:dashed',
  },
  blink: { text: blinking('status-blink'), fill: blinking('status-blink-fill'), line: blinking('status-blink-line') },
  invert: { text: 'background:var(--tone);color:var(--u-widget-bg);padding:0 .25em' },
  stamp: { text: 'outline:1.5px solid var(--tone);outline-offset:3px' },
};
// A fill or a line goes by itself: what stands on it stays readable.
const BLINK = '@keyframes status-blink{to{opacity:.35}}@keyframes status-blink-fill{to{background-color:transparent}}@keyframes status-blink-line{to{border-color:transparent}}@media (prefers-reduced-motion:reduce){[data-ub-status]{animation:none!important}}';

function statusCss(words: readonly string[], { looks, statuses = {} }: ClassContext): string {
  let css = '';
  const on = { text: [] as string[], fill: [] as string[], line: [] as string[] };
  for (const word of words) {
    const said = expandLook(word, looks).filter(w => toneWord(w) && !w.includes(':'));
    const selector = toEscapedSelector(word);
    // `bg-held` in a legend is drawn as a thing that is held: its colour and its emphasis. Words named so take the colour alone.
    for (const w of expandLook(word, looks)) {
      const name = !/^(bg|border)-/.test(w) ? undefined : namedStatus(w, Object.keys(statuses));
      const emphasis = name === undefined ? undefined : statuses[name]!.emphasis;
      const declarations = emphasis && EMPHASIS[emphasis][w.startsWith('bg-') ? 'fill' : 'line'];
      if (declarations) css += `${selector}{--tone:var(--u-widget-tone-${statuses[name!]!.tone});${declarations}}`;
    }
    if (said.some(w => w.startsWith('text-'))) on.text.push(selector);
    if (said.some(w => w.startsWith('bg-'))) on.fill.push(selector);
    if (said.some(w => w.startsWith('border-'))) on.line.push(selector);
  }
  for (const [name, { tone, emphasis }] of Object.entries(statuses)) {
    const at = `[data-ub-status=${JSON.stringify(name)}]`;
    css += `${at}{--tone:var(--u-widget-tone-${tone})}`;
    if (emphasis === undefined) continue;
    for (const [where, declarations] of Object.entries(EMPHASIS[emphasis]) as [keyof typeof on, string][]) {
      if (on[where].length > 0) css += `${at}:is(${on[where].join(',')}){${declarations}}`;
    }
  }
  return css.includes('status-blink') ? css + BLINK : css;
}

/** The CSS of the element's class words — empty when it uses none of the vocabulary — to stand ahead of the element's own. */
export async function classCss(element: { template?: string; style?: string }, context: ClassContext): Promise<string> {
  const words = utilityWords(element);
  const status = context.statuses !== undefined ? statusCss(words, context) : '';
  if (words.length === 0) return status;
  const { css, matched } = await (await generatorFor(context)).generate(new Set(words), { preflights: true, minify: true });
  if (matched.size === 0) return status;
  const drawn = RESET + status + css;
  return checkStyle(drawn, []).length === 0 ? drawn : status;
}

/** The words nothing answers for: not the vocabulary's, not a look, not the element's own. */
export async function unknownWords(words: readonly string[], context: ClassContext): Promise<string[]> {
  const { matched } = await (await generatorFor(context)).generate(new Set(words), { preflights: false });
  return words.filter(word => !matched.has(word));
}
