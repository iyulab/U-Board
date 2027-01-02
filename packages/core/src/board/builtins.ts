// The spatial built-ins U-Board draws itself — a marker, a label, a legend, a line — as elements of the picture model:
// markup the renderer's element layer draws in an isolated root, with the widgets' tokens and tones. Their names start
// with `u-board-`, which a board's own elements do not.

import { TONES } from '../tones.js';
import type { ElementDefinition } from '../view-document.js';

/** Each tone as the colour `--c` a part is drawn in, by its `data-tone`. */
const TONE_RULES = TONES.map(t => `[data-tone="${t}"]{--c:var(--u-widget-tone-${t})}`).join('');

const text = { type: 'string' } as const;

/** A status's words drawn as a stamp — a heavy frame, a little turned — when its emphasis is `stamp`. */
const STAMP = '.sm[data-emphasis="stamp"] .st:not(:empty),.mk[data-emphasis="stamp"] .st:not(:empty){display:inline-block;width:fit-content;padding:1px 6px;border:2px solid var(--c);border-radius:3px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;transform:rotate(-6deg)}';

/** A status's words struck through, in the status's colour — when its emphasis is `strike`: cancelled, withdrawn. */
const STRIKE = '.sm[data-emphasis="strike"] figcaption,.mk[data-emphasis="strike"] .txt{text-decoration:line-through;text-decoration-color:var(--c);text-decoration-thickness:2px}';

/** The blink of an emphasis — the drawing at `TARGET` gone and back, or ringed when the reader asks for less motion. */
const BLINK = '@keyframes ub-blink{to{visibility:hidden}}TARGET{animation:ub-blink 1.2s steps(2,start) infinite}@media (prefers-reduced-motion:reduce){TARGET{animation:none;outline:2px solid var(--c);outline-offset:2px}}';

/** The size of a marker's point — what a link meets when the marker's words are on a side of it (`labelAt`). */
export const MARKER_JOINT = 14;

/** A point on a canvas, in its status, with its name, its status's words and a note. */
export const MARKER: ElementDefinition = {
  render: 'template',
  props: { type: 'object', properties: { name: text, tone: text, status: text, emphasis: text, glyph: text, note: text, shape: { enum: ['dot', 'pin', 'ring'] }, labelAt: { enum: ['', 'right', 'left', 'above', 'below'] }, side: { enum: ['', 'right', 'left', 'above', 'below'] }, say: { enum: ['', 'all', 'line', 'name', 'none'] }, words: text } },
  template:
    '<div class="mk {{shape}} at-{{labelAt}} to-{{side}} say-{{say}}" title="{{words}}" data-tone="{{tone}}" data-emphasis="{{emphasis}}"><i><b class="gl">{{glyph}}</b></i><span class="txt"><b>{{name}}</b><span class="st">{{status}}</span><small>{{note}}</small></span></div>',
  style:
    `.mk{--c:var(--u-widget-tone-idle);display:flex;align-items:center;gap:6px;height:100%;font:12px var(--u-widget-font-family);color:var(--u-widget-text)}${TONE_RULES}` +
    '.mk i{flex:none;width:14px;height:14px;border-radius:50%;background:var(--c)}.mk.ring i{background:none;border:3px solid var(--c)}' +
    '.mk.pin i{border-radius:50% 50% 50% 0;transform:rotate(-45deg) scale(.7071)}.txt{display:grid;line-height:1.2;min-width:0}' +
    '.txt b,.st,small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.st{color:var(--c);font-weight:600}.st:empty,small:empty{display:none}' +
    'small{color:var(--u-widget-text-secondary)}' +
    // With `labelAt` the point is the middle of the box and the words go on a side of it — so a link to the box meets the point.
    '.mk[class*=" at-"]:not(.at-){position:relative;display:block}.mk[class*=" at-"]:not(.at-) i{position:absolute;left:50%;top:50%;box-sizing:border-box;margin:-7px 0 0 -7px}' +
    '.mk[class*=" at-"]:not(.at-) .txt{position:absolute}.at-right .txt{left:calc(50% + 14px);top:50%;transform:translateY(-50%)}' +
    '.at-left .txt{right:calc(50% + 14px);top:50%;transform:translateY(-50%);text-align:right}' +
    '.at-below .txt{left:0;right:0;top:calc(50% + 14px);text-align:center}.at-above .txt{left:0;right:0;bottom:calc(50% + 14px);text-align:center}' +
    // Words placed where there is room (`labelAt: "auto"`, settled as it is drawn — `placeMarkerLabels` gives the box that holds the point and them):
    // on a side of the point, under each other, on one line, the name alone, or none. What is not drawn is still read by a screen reader.
    '.to-below,.to-above{flex-direction:column;gap:5px;text-align:center}.to-above{flex-direction:column-reverse}.to-right,.to-left{gap:7px}.to-left{flex-direction:row-reverse;text-align:right}' +
    '.mk:is(.to-below,.to-above,.to-right,.to-left){position:relative}.mk:is(.to-below,.to-above,.to-right,.to-left) .txt{max-width:100%}.say-line .txt{display:flex;gap:6px}' +
    '.say-none{justify-content:center}.say-name :is(.st,small),.say-none .txt{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}' +
    // A status's emphasis, the second channel besides colour, as the widgets draw it: the point inverted (a dot hollow, a ring filled), hatched,
    // or blinking — outlined instead for a reader who asks for less motion — and the status's words as a stamp.
    '.mk[data-emphasis="invert"] i{background:var(--u-widget-bg,#fff);box-shadow:inset 0 0 0 3px var(--c)}.mk.ring[data-emphasis="invert"] i{background:var(--c);box-shadow:none}' +
    '.mk[data-emphasis="hatch"] i{background:repeating-linear-gradient(-45deg in srgb,var(--c) 0 2px,transparent 2px 4px);box-shadow:inset 0 0 0 2px var(--c)}' +
    // A status's mark (△, Q?) in the point, in the colour the point is not: it reads on a filled dot, a hollow one and a ring alike.
    '.mk i{display:flex;align-items:center;justify-content:center;box-sizing:border-box}.gl{display:block;font:700 9px/1 var(--u-widget-font-family);color:var(--u-widget-bg,#fff)}.gl:empty{display:none}.mk.ring .gl{font-size:7px}' +
    '.mk.ring .gl,.mk[data-emphasis="invert"] .gl{color:var(--c)}.mk.ring[data-emphasis="invert"] .gl{color:var(--u-widget-bg,#fff)}' +
    '.mk[data-emphasis="hatch"] .gl{color:var(--u-widget-text);text-shadow:0 0 2px var(--u-widget-bg,#fff),0 0 2px var(--u-widget-bg,#fff)}.mk.pin .gl{transform:rotate(45deg) scale(1.414)}' +
    STAMP + STRIKE + BLINK.replace(/TARGET/g, '.mk[data-emphasis="blink"] i'),
};

/** A marker drawn as one of the board's symbols — in its status's colour — with its name, status and note under it. */
export const MARKER_SYMBOL: ElementDefinition = {
  render: 'template',
  props: { type: 'object', properties: { symbol: text, name: text, tone: text, status: text, emphasis: text, glyph: text, note: text } },
  template:
    '<figure class="sm" data-tone="{{tone}}" data-emphasis="{{emphasis}}"><svg class="sym" aria-hidden="true"><use href="#{{symbol}}" width="100%" height="100%"/></svg>' +
    '<figcaption><b class="gl">{{glyph}}</b><b>{{name}}</b><span class="st">{{status}}</span><small>{{note}}</small></figcaption></figure>',
  style:
    `.sm{--c:var(--u-widget-tone-idle);margin:0;display:grid;grid-template-rows:minmax(0,1fr) auto;height:100%;font:12px var(--u-widget-font-family);color:var(--u-widget-text)}${TONE_RULES}` +
    '.sym{width:100%;height:100%;fill:var(--c)}figcaption{display:flex;gap:6px;align-items:baseline;min-width:0}' +
    'figcaption b,.st,small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.st{color:var(--c);font-weight:600}.st:empty,small:empty{display:none}' +
    'small{color:var(--u-widget-text-secondary)}.gl{color:var(--c);font-weight:700}.gl:empty{display:none}' +
    '.sm[data-emphasis="invert"] .sym{background:var(--c);fill:var(--u-widget-bg,#fff);border-radius:4px;padding:2px;box-sizing:border-box}' +
    '.sm[data-emphasis="hatch"] .sym{background:repeating-linear-gradient(-45deg in srgb,color-mix(in srgb,var(--c) 22%,transparent) 0 6px,transparent 6px 13px)}' +
    STAMP + STRIKE + BLINK.replace(/TARGET/g, '.sm[data-emphasis="blink"] .sym'),
};

/** A text on a canvas, in its status's colour when it has one. */
export const LABEL: ElementDefinition = {
  render: 'template',
  props: { type: 'object', properties: { text, tone: text, scale: text, ink: text, face: text } },
  template: '<span class="lb" data-tone="{{tone}}" data-scale="{{scale}}" data-ink="{{ink}}" data-face="{{face}}"><span class="tx">{{text}}</span></span>',
  // The ink is the colour a label is drawn in unless it has a status: `:where` keeps the ink's rules as weak as the tones' and
  // they come first, so a status wins. A pill is the text on a faint face of the ink, as wide as the text.
  style:
    '.lb{--c:var(--u-widget-text);display:flex;align-items:center;height:100%;font:600 14px var(--u-widget-font-family);color:var(--c)}' +
    ':where(.lb)[data-ink="muted"]{--c:var(--u-widget-text-secondary)}:where(.lb)[data-ink="accent"]{--c:var(--u-widget-primary)}' +
    TONE_RULES +
    '.lb[data-scale="small"]{font-size:10.5px}.lb[data-scale="large"]{font-size:17.5px}.lb[data-scale="xlarge"]{font-size:24.5px}.lb[data-scale="xxlarge"]{font-size:35px}' +
    '.lb[data-face="pill"] .tx{padding:.15em .7em;border-radius:999px;background:color-mix(in srgb,var(--c) 12%,transparent);line-height:1.4}',
};

/** The board's statuses, each its colour and words, under a title when it has one. */
export const LEGEND: ElementDefinition = {
  render: 'template',
  props: {
    type: 'object',
    properties: { title: text, items: { type: 'array', items: { type: 'object', properties: { tone: text, label: text, glyph: text } } } },
  },
  template: '<div class="lgw"><p class="lt">{{title}}</p><ul class="lg">{{#items}}<li data-tone="{{tone}}"><i>{{glyph}}</i>{{label}}</li>{{/items}}</ul></div>',
  style:
    '.lgw{display:flex;flex-direction:column;height:100%;box-sizing:border-box;font:12px var(--u-widget-font-family);color:var(--u-widget-text)}' +
    '.lt{margin:0;padding:4px 6px 0;font-weight:700}.lt:empty{display:none}' +
    `.lg{list-style:none;margin:0;padding:4px 6px;display:flex;flex:1;flex-wrap:wrap;align-content:center;gap:4px 14px;min-height:0;box-sizing:border-box}${TONE_RULES}` +
    '.lg li{display:flex;align-items:center;gap:5px}.lg i{display:grid;place-items:center;min-width:12px;height:12px;border-radius:3px;background:var(--c);color:var(--u-widget-bg);font-style:normal;font-size:9px}',
};

/**
 * A line or a path in a box of its own: `d` drawn in the box's coordinates, stretched to the node, in a tone (its
 * `--c`), dashed or not.
 */
export function lineElement(d: string, box: { width: number; height: number }, look: { tone?: string; width: number; dash: boolean }): ElementDefinition {
  return {
    render: 'template',
    template:
      `<svg class="ln" width="100%" height="100%" viewBox="0 0 ${box.width} ${box.height}" preserveAspectRatio="none" data-tone="${look.tone ?? 'idle'}">` +
      `<path d="${d}" fill="none" stroke-width="${look.width}"${look.dash ? ' stroke-dasharray="8 6"' : ''} stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    style: `.ln{display:block;overflow:visible;pointer-events:none}.ln path{stroke:var(--c)}${TONE_RULES}`,
  };
}

/**
 * A line or a path that shows a state: its outline in the tone of the field's state (`tone`, bound), and — for a path — its
 * inside as a faint tint of the tone (`fill: "tone"`) or as diagonal lines in it (`fill: "hatch"`, or `hatch: "true"` — the
 * state's emphasis, bound). The three are drawn and shown by the attributes `data-fill` and `data-hatch`, which the style reads.
 * Its outline takes the state's emphasis as a link does (`form`, bound): `dashed`, `flowing` (a dotted line whose dots travel along
 * it, and stand still for a reader who asks for less motion — still a dotted line, apart from a dashed one) or `thick`. Where the
 * state gives it no form, `flows` (`"true"`, bound to a field of its own) makes it flow.
 */
export function stateLineElement(d: string, box: { width: number; height: number }, look: { width: number; dash: boolean }): ElementDefinition {
  return {
    render: 'template',
    props: { type: 'object', properties: { tone: text, fill: { enum: ['none', 'tone', 'hatch'] }, hatch: text, form: text, flows: text } },
    template:
      `<svg class="ln" width="100%" height="100%" viewBox="0 0 ${box.width} ${box.height}" preserveAspectRatio="none" data-tone="{{tone}}" data-fill="{{fill}}" data-hatch="{{hatch}}" data-form="{{form}}" data-flows="{{flows}}">` +
      '<defs><pattern id="h" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0V8" stroke-width="1"/></pattern></defs>' +
      `<path class="tint" d="${d}" stroke="none"/><path class="hat" d="${d}" fill="url(#h)" stroke="none"/>` +
      `<path class="out" d="${d}" fill="none" stroke-width="${look.width}"${look.dash ? ' stroke-dasharray="8 6"' : ''} stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    style:
      `.ln{--c:var(--u-widget-tone-idle);display:block;overflow:visible;pointer-events:none}${TONE_RULES}` +
      '.out{stroke:var(--c)}.ln pattern path{stroke:var(--c)}.tint,.hat{display:none}' +
      '.ln[data-fill="tone"] .tint{display:inline;fill:var(--c);fill-opacity:.16}' +
      '.ln[data-fill="tone"][data-hatch="true"] .tint{display:none}' +
      '.ln[data-fill="hatch"] .hat,.ln[data-hatch="true"] .hat{display:inline}' +
      // Dashed is 8 on, 6 off. Flowing is dots — a hair of line the width apart, which the round caps make a dot each — and its period (the
      // offset the animation runs back by) is one dot and its gap, so the pattern travels forward along the line.
      `.ln[data-form="dashed"] .out{stroke-dasharray:8 6}.ln:is([data-form="flowing"],[data-form=""][data-flows="true"]) .out{stroke-dasharray:.01 ${look.width * 2}}.ln[data-form="thick"] .out{stroke-width:${look.width * 2}}` +
      `@keyframes ub-flow{to{stroke-dashoffset:-${look.width * 2 + 0.01}}}.ln:is([data-form="flowing"],[data-form=""][data-flows="true"]) .out{animation:ub-flow .5s linear infinite}@media (prefers-reduced-motion:reduce){.ln:is([data-form="flowing"],[data-form=""][data-flows="true"]) .out{animation:none}}`,
  };
}
