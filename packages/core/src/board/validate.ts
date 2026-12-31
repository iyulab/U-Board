// The structural checks of a board. Each problem names where it is (a JSON Pointer
// into the board) and says how to write it instead — the reader is often a model, which fixes what it is told.
//
// This covers the board's shape: its version, look, statuses, data reads and what their fields mean, its elements,
// parts — their kinds, what they read, how they are reused — and every layout with its shapes and links.

import { has, matchesOf } from '../portable.js';
import { groupsItems, showsItems, STATE_MARK_KINDS, tellsSeriesApart, unsettledValues, VALUE_AXIS_KINDS } from './chart-values.js';
import { groupReach } from './group-reach.js';
import { PART_KINDS, boardWordFor, partKind, saysEmpty, type PartKind } from './kinds.js';
import { PALETTE_KEYS } from '../tones.js';
import { EVENT_VALUE, EVENT_VALUE_HOLE, isDataLink, isTriggerLink, type ViewSkin } from '../view-document.js';
import { ELEMENT_THEME, accentTokens, skinTokens } from '../renderer/element-template.js';
import { EMPHASES, FRAMES, NUMERAL_FACES, NUMERAL_SCALES, TONES } from './types.js';
import { isNumeralWeight } from '../numerals.js';
import { checkStyle, checkTemplateMarkup, isResourceOrigin } from '../elements/markup-policy.js';
import { isWhereValue } from '../where.js';
import { expandVariables, isFree, isListed, isValueOfKind, isVariableRef, VARIABLE_KINDS, variableValues, variablesOf } from './variables.js';
import { VIEW_BOX, symbolReferences } from '../elements/symbols.js';
import { DRAWING_COLOR_FORMS, isDrawingColor, isFontStack, isSkinColor } from '../css-color.js';
import { FONT_FAMILY, FONT_SRC, MAX_FONTS, MAX_INLINE_FONT } from './fonts.js';
import { THEME_COLORS, isThemeColor } from '../theme-colors.js';
import { parseTemplate } from '../elements/template.js';
import { classWords, drawsStatus, splitWords, statusField, type Looks } from '../elements/classes.js';
import { unknownKeys } from './schema-keys.js';
import { readNamed } from './read-name.js';

/**
 * A problem in a board: where (a JSON Pointer) and what to write instead. A `hint` is advice — the board is right as
 * it is, and there is a better way to write it.
 */
export interface BoardIssue {
  at: string;
  message: string;
  hint?: true;
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const list = (names: Iterable<string>, max = 12) => {
  const all = [...names];
  return all.length === 0 ? 'none' : all.slice(0, max).join(', ') + (all.length > max ? ', …' : '');
};

/** `var(--u-widget-…, fallback)` — the fallback may hold one level of parentheses (`rgba(…)`). */
const TOKEN_WITH_FALLBACK = /var\(\s*(--u-widget-[a-z0-9-]+)\s*,\s*(?:[^()]|\([^()]*\))*\)/gi;
const QUOTED_URL = /url\(\s*(?:"[^"]*"|'[^']*')\s*\)/g;

/**
 * The advice for the theme tokens a piece of element CSS gives a fallback: the theme sets them all, so the fallback is
 * never drawn — the element takes the theme's colour, where an author would expect their own. `named` are the tokens the
 * board's skin and accent set; for those the token follows the board, and the fallback is only unused, not misleading.
 * A token only a skin sets (`--u-widget-radius`) keeps its fallback. A picture written as a quoted `url(…)` is an image and
 * reads no CSS variables, so there the fallback is the colour drawn (and the skin's, where it names the token) — left out here.
 */
function deadFallback(css: string, at: string, named: ReadonlySet<string>): BoardIssue[] {
  const found = matchesOf(css.replace(QUOTED_URL, ''), TOKEN_WITH_FALLBACK).filter(m => m[1]!.toLowerCase() in ELEMENT_THEME.light && !named.has(m[1]!.toLowerCase()));
  if (found.length === 0) return [];
  const token = found[0]![1]!.toLowerCase();
  const others = [...new Set(found.map(m => m[1]!.toLowerCase()))].filter(t => t !== token);
  return [{
    at,
    message:
      `"${found[0]![0]}" never draws its fallback — the theme always sets ${token}, so it is the theme’s colour (a skin that names it replaces that); ` +
      `write the colour itself to keep it fixed, or leave the fallback out${others.length > 0 ? ` (also ${others.join(', ')})` : ''}`,
    hint: true,
  }];
}

/** The keys every part may have, whatever its kind. */
/** What a `where` value is, in words: the one message every place that checks one gives. */
/** What a click on which is about an item. */
const CLICKED_ITEMS = 'a part made per item (each), a table, a list, or a chart with categories (bar, line, area, waterfall)';
const WHERE_VALUE_SAYS = 'a "where" value is a string, a number or true/false — or { "not": value } (any other), { "in": [values] } (one of them)';
const PART_FIELDS = ['as', 'use', 'of', 'each', 'title', 'show', 'highlight', 'dim', 'empty'] as const;
/** What a part drawn by a widget may also say: the frame it is drawn in and the style of its title, in place of the skin's. */
const PART_LOOK = ['frame', 'titles'] as const;
const TITLE_STYLES = ['plain', 'band', 'tab'] as const;
/** The kinds that draw their title inside themselves (a stat's label, a card's title, a gauge's subtitle, a header's text): the
 *  band and the tab are drawn by the widget host around the title it draws itself, so they never reach these. */
const OWN_TITLE_KINDS = ['stat', 'status-card', 'gauge', 'header'];
/** The kinds that show a state by its colour (and a glyph, a word) and draw none of its emphasis — a stat, a status card, a table's rows, a status grid and a marker do. (A table's cells are checked apart: a column's state is its colour only.) */
const COLOUR_ONLY_KINDS = ['stat-list', 'gauge', 'list', 'bar-list', 'header'];

/** The kinds that draw rows — a chart, a list, a table, a bar list, a status grid. Given one item they draw nothing: the widget answers
 *  its «invalid spec» card, or (a bar list, a status grid, a histogram) an empty card that reports no problem. */
const drawsRows = (kind: string) => kind.startsWith('chart.') || ['list', 'table', 'bar-list', 'status-grid'].includes(kind);

/** The spans (twelfths) that take whole columns of a cell `cell` columns wide. */
const spanSteps = (cell: number) => list(Array.from({ length: 12 }, (_, i) => i + 1).filter(s => (cell * s) % 12 === 0).map(String));

/** What a board says at its top, in the order it is written. */
/** The options of a part that name a field of each item it shows, by kind — where `"key"` is not one. */
const KEY_FIELD_OPTIONS: Readonly<Record<string, readonly string[]>> = {
  'bar-list': ['label', 'value'],
  'status-grid': ['label', 'value'],
  list: ['primary', 'secondary', 'trailing', 'badge', 'time'],
};

/** The frames whose corners are square — a skin's `radius` does not round them. */
const SQUARE_FRAMES: readonly string[] = ['bevel', 'well', 'block', 'double'];
const FONT_FORMS = 'fonts is a list — [{ "family": "Noto Sans KR", "src": "https://…", "weight"?: 400, "style"?: "normal" }], each a font the board loads once';
const SKIN_KEYS = ['font', 'display', 'mono', 'palette', 'frame', 'radius', 'shadow', 'titles', 'density', 'numerals', 'looks'];
/** The sides of a marker's point its words may go on. */
const MARKER_SIDES = ['right', 'left', 'above', 'below', 'auto'];
/** The shapes a marker's point is drawn in — the same three its drawing (`MARKER` in `builtins.ts`) takes. */
/** Whether a rise is good news — the widget library's words. */
const POLARITIES = ['higher-better', 'lower-better', 'neutral'];
const MARKER_SHAPES = ['dot', 'pin', 'ring'];
const BOARD_SECTIONS = ['board', 'statuses', 'symbols', 'elements', 'variables', 'data', 'presets', 'parts', 'layout', 'triggers'] as const;

/** The types an element's prop may be. */
const PROP_TYPES = ['number', 'string', 'boolean', 'list', 'object'];

/** `{{…}}` in a text: the name inside, as written. */
const HOLE = /\{\{([^}]*)\}\}/g;

/** What a link has (`Link`). */
const LINK_KEYS = ['from', 'to', 'of', 'show', 'label', 'tone', 'route', 'width', 'weight', 'dash', 'flow', 'arrow'] as const;

/** The `{{$name}}` and `[$name]` a text reads, and the names they say. */
const VARIABLE_NAMES = /\{\{\s*\$([\w-]+)\s*\}\}|\[\$([\w-]+)\]/g;

/**
 * The checks of a board's variables: what they declare, and that every place that reads one — a data's `where` and `path`, an `of`,
 * a text — names a declared one. The rest of the board is then checked with each variable written out as its default.
 */
function checkVariables(raw: Obj, fail: (at: string, message: string) => void): void {
  const declared = variablesOf(raw);
  const names = Object.keys(declared);
  const data = isObj(raw.data) ? raw.data : {};
  if (raw.variables !== undefined && !isObj(raw.variables)) fail('/variables', 'variables is an object — { "line": { "options": ["L1", "L2"], "default": "L1" } }');
  for (const [name, v] of Object.entries(isObj(raw.variables) ? raw.variables : {})) {
    const at = `/variables/${name}`;
    if (!/^[\w-]+$/.test(name)) fail(at, 'a variable is named with letters, digits, "_" and "-"');
    if (!isObj(v)) { fail(at, 'a variable is { "options": ["L1", "L2"], "default": "L1" } — its options are a list of words, or { "from", "key" } to read them'); continue; }
    for (const key of Object.keys(v)) if (!['label', 'options', 'kind', 'default'].includes(key)) fail(`${at}/${key}`, `a variable has no "${key}" — it has label, options, kind, default`);
    if (v.label !== undefined && typeof v.label !== 'string') fail(`${at}/label`, 'a label is words');
    const o = v.options;
    if (v.kind !== undefined) {
      const kinds = (VARIABLE_KINDS as readonly string[]).join(', ');
      const sample = v.kind === 'number' ? '"0"' : v.kind === 'date' ? '"2026-01-01"' : v.kind === 'datetime' ? '"2026-01-01T00:00:00Z"' : '"all"';
      if (o !== undefined) fail(at, 'a variable has options (a set of values) or a kind (a shape of value), not both');
      else if (typeof v.kind !== 'string' || !(VARIABLE_KINDS as readonly string[]).includes(v.kind)) fail(`${at}/kind`, `a kind is one of ${kinds}`);
      else if (typeof v.default !== 'string') fail(`${at}/default`, `a variable of a kind needs a default of that kind — e.g. ${sample}`);
      else if (!isValueOfKind(v.kind as 'text', v.default)) fail(`${at}/default`, `"${v.default}" is not a ${v.kind} — e.g. ${sample}`);
      continue;
    }
    if (Array.isArray(o)) {
      if (o.length === 0 || !o.every(x => typeof x === 'string' && x !== '')) fail(`${at}/options`, 'listed options are a list of words, at least one');
      else if (new Set(o).size !== o.length) fail(`${at}/options`, 'an option is listed once');
    } else if (isObj(o)) {
      if (typeof o.from !== 'string' || typeof o.key !== 'string' || Object.keys(o).length !== 2) fail(`${at}/options`, 'options read from a data are { "from": "<data>", "key": "<field>" }');
      else if (!(o.from in data)) fail(`${at}/options/from`, `no data "${o.from}" — declare it under /data (${list(Object.keys(data))})`);
    } else fail(`${at}/options`, 'options are a list of words — ["L1", "L2"] — or { "from": "<data>", "key": "<field>" } to read the keys of the items a data reads');
    if (v.default !== undefined) {
      if (typeof v.default !== 'string' || v.default === '') fail(`${at}/default`, 'a default is one of the options, or "first"');
      else if (Array.isArray(o) && !o.includes(v.default)) fail(`${at}/default`, `"${v.default}" is not one of the options — ${list(o as string[])}`);
    }
  }

  const unknown = (at: string, name: string) =>
    fail(at, names.length === 0 ? `"$${name}" reads a variable, but the board declares none — declare it under /variables` : `no variable "${name}" — declared: ${list(names)}`);
  const walk = (v: unknown, at: string, parent: string) => {
    if (typeof v === 'string') {
      for (const m of matchesOf(v, VARIABLE_NAMES)) {
        const name = (m[1] ?? m[2])!;
        if (!(name in declared)) unknown(at, name);
        else if (isFree(declared[name]!) && (parent === 'data-path' || m[2] !== undefined)) {
          fail(at, `"${name}" is a variable of a kind — a value no list names — so it is read in a where ({ "variable": "${name}" }) or a text ({{$${name}}}); a ${parent === 'data-path' ? 'path' : 'of'} takes a value from a set the board or its data has named`);
        } else if (parent === 'data-path' && !isListed(declared[name]!)) {
          fail(at, `"${name}" reads its options from a data — a path takes only a variable whose options the board lists; read it in a where ({ "variable": "${name}" }) or an of (…[$${name}]) instead`);
        }
      }
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}/${i}`, parent));
    else if (isObj(v)) {
      if (isVariableRef(v)) fail(at, `{ "variable": "${v.variable}" } is read in a data's where — a text takes {{$${v.variable}}}, an of takes …[$${v.variable}]`);
      else for (const [k, x] of Object.entries(v)) walk(x, `${at}/${k}`, parent);
    }
  };
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'variables' || key === 'elements') continue;
    if (key !== 'data' || !isObj(value)) { walk(value, `/${key}`, key); continue; }
    for (const [q, query] of Object.entries(value)) {
      if (!isObj(query)) continue;
      for (const [k, x] of Object.entries(query)) {
        const at = `/data/${q}/${k}`;
        if (k === 'where' && isObj(x)) {
          for (const [field, w] of Object.entries(x)) {
            if (isVariableRef(w)) { if (!(w.variable in declared)) unknown(`${at}/${field}`, w.variable); }
            else walk(w, `${at}/${field}`, 'data');
          }
        } else walk(x, at, k === 'path' ? 'data-path' : 'data');
      }
    }
  }

  // A link goes where the board's author wrote: a value that comes from a data, or from outside (a kind takes any), fills its path,
  // query or fragment — written into the address it would choose the site.
  for (const [i, t] of (Array.isArray(raw.triggers) ? raw.triggers : []).entries()) {
    for (const [j, a] of (isObj(t) && Array.isArray(t.do) ? t.do : []).entries()) {
      if (!isObj(a) || a.action !== 'open-link' || typeof a.url !== 'string') continue;
      const address = /^(?:\/|https:\/\/[^/?#]*(?=[/?#]))/.exec(a.url)?.[0] ?? a.url;
      for (const m of matchesOf(address, VARIABLE_NAMES)) {
        const variable = declared[(m[1] ?? m[2])!];
        if (variable !== undefined && !isListed(variable)) fail(`/triggers/${i}/do/${j}/url`, `"${m[0]}" takes a value the board does not list, so it fills the path, query or fragment of a link — not the address it goes to`);
      }
    }
  }
}

/** A field that has to give a state and has none: what is missing, and the shape that supplies it. */
function noStateMessage(field: string, data: string, what: string): string {
  return `"${field}" has no "state" in /data/${data}/fields — ${what} needs one: "fields": { "${field}": { "state": { "<value>": "<status>" } } } ("raw" when its values already are status names)`;
}

export function validateBoard(input: unknown): BoardIssue[] {
  const issues: BoardIssue[] = [];
  const fail = (at: string, message: string) => void issues.push({ at, message });
  /** The skin's looks: names for class words, which may use one another but not themselves. */
  function checkLooks(looks: unknown): void {
    const at = '/board/skin/looks';
    if (!isObj(looks)) { fail(at, 'looks name class words — { "label": "font-mono text-xs text-muted" }, then class="label" in a template'); return; }
    for (const [name, words] of Object.entries(looks)) {
      if (!/^[a-z][a-z0-9-]*$/.test(name)) fail(`${at}/${name}`, `a look's name is lowercase letters, digits and "-", starting with a letter — not "${name}"`);
      if (typeof words !== 'string') { fail(`${at}/${name}`, 'a look is class words in one text — "font-mono text-xs text-muted"'); continue; }
      if (words.includes('{{')) fail(`${at}/${name}`, 'a look has no {{holes}} — a value is written in the template; what follows a status is a word for that status, "stale:line-through"');
      else if (/[{};]/.test(words)) fail(`${at}/${name}`, 'a look is class words, not CSS — "p-3 text-muted"; CSS goes in an element’s "style"');
      for (const issue of checkStyle(words, [])) fail(`${at}/${name}`, issue.message);
      const from = (word: string, seen: string[]): boolean => has(looks, word) && typeof looks[word] === 'string' && (seen.includes(word) || splitWords(looks[word]).some(w => from(w, [...seen, word])));
      if (from(name, [])) fail(`${at}/${name}`, `the look "${name}" comes back to itself — write its words out`);
    }
  }

  /** A `numerals` setting — a skin's, or a part's: `{ scale, weight }`. `what` is what it sets, for the message. */
  const checkNumerals = (value: unknown, at: string, what: string) => {
    if (!isObj(value)) { fail(at, `numerals is an object — { "scale": "large", "weight": 300 }: how large and how heavy ${what} are`); return; }
    for (const key of Object.keys(value)) {
      if (key !== 'scale' && key !== 'weight' && key !== 'face') fail(`${at}/${key}`, `numerals has no "${key}" — it has scale (${Object.keys(NUMERAL_SCALES).join(' · ')}), weight (100–900) and face (${Object.keys(NUMERAL_FACES).join(' · ')})`);
    }
    if (value.scale !== undefined && !Object.keys(NUMERAL_SCALES).includes(value.scale as string)) fail(`${at}/scale`, `a scale is ${Object.keys(NUMERAL_SCALES).join(' · ')}`);
    if (value.weight !== undefined && !isNumeralWeight(value.weight)) fail(`${at}/weight`, 'a weight is a whole number from 100 (thin) to 900 (black)');
    if (value.face !== undefined && !Object.keys(NUMERAL_FACES).includes(value.face as string)) fail(`${at}/face`, `a face is ${Object.keys(NUMERAL_FACES).join(' · ')} — the body's font, or the skin's mono (digits of one width)`);
  };

  if (!isObj(input)) return [{ at: '', message: 'a board is a JSON object' }];
  for (const key of Object.keys(input)) {
    if (!(BOARD_SECTIONS as readonly string[]).includes(key)) fail(`/${key}`, `a board has no "${key}" — its sections are ${BOARD_SECTIONS.join(', ')}`);
  }
  checkVariables(input, fail);
  // The rest is checked with each variable written out as its default: the same structure, an ordinary board.
  const board = expandVariables(input, variableValues(variablesOf(input)));

  // ── look ──
  const head = isObj(board.board) ? board.board : {};
  for (const key of Object.keys(head)) {
    if (!['title', 'theme', 'accent', 'skin', 'fonts'].includes(key)) fail(`/board/${key}`, `"board" has no "${key}" — it has title, theme, accent, skin, fonts`);
  }
  if (head.theme !== undefined && head.theme !== 'light' && head.theme !== 'dark') fail('/board/theme', 'a theme is "light" or "dark"');
  // The accent is a colour itself — drawn as the accent tone and a header's banner, so only the forms every canvas reads.
  if (head.accent !== undefined) {
    if (typeof head.accent === 'string' && isThemeColor(head.accent)) {
      fail('/board/accent', `the board's accent is a colour itself — a tone (${THEME_COLORS.join(', ')}) goes where a part is coloured`);
    } else if (typeof head.accent !== 'string' || !isDrawingColor(head.accent) || /^(none|transparent)$/i.test(head.accent.trim())) {
      fail('/board/accent', `an accent is a colour — ${DRAWING_COLOR_FORMS.replace(/, "transparent" or "none"$/, '')}`);
    }
  }
  // A skin is an object. Written as a frame's name (`"skin": "ticket"`, the natural first try) it used to be read as no skin at all —
  // the board passed and looked as if it had none; the keys it does not have (`background`, `colors` …) were left out the same way.
  if (head.skin !== undefined && !isObj(head.skin)) {
    const named = typeof head.skin === 'string' && (FRAMES as readonly string[]).includes(head.skin) ? ` — a frame name goes in "frame": { "frame": "${head.skin}" }` : '';
    fail('/board/skin', `a skin is an object — { "palette": { "paper", "ink", "muted", "rule" }, "font", "frame", "radius", "shadow" }${named}`);
  }
  const skin = isObj(head.skin) ? head.skin : {};
  for (const key of Object.keys(skin)) {
    if (!SKIN_KEYS.includes(key)) fail(`/board/skin/${key}`, `a skin has no "${key}" — it has ${SKIN_KEYS.join(', ')}`);
  }
  if (skin.palette !== undefined && !isObj(skin.palette)) fail('/board/skin/palette', 'a palette is an object — { "paper", "ink", "muted", "rule" }, each a colour');
  if (isObj(skin.palette)) {
    for (const key of Object.keys(skin.palette)) {
      if (!(PALETTE_KEYS as readonly string[]).includes(key)) fail(`/board/skin/palette/${key}`, `a palette has no "${key}" — it has ${PALETTE_KEYS.join(', ')}: paper is a framed part's fill, ink the text on it, muted the quieter text, rule the lines, backdrop the board's own background, a tone's name that tone's colour`);
    }
  }
  if (skin.frame !== undefined && !(FRAMES as readonly unknown[]).includes(skin.frame)) fail('/board/skin/frame', `"${String(skin.frame)}" is not a frame — use ${FRAMES.join(' · ')}`);
  if (skin.shadow !== undefined && !['none', 'soft', 'hard'].includes(skin.shadow as string)) fail('/board/skin/shadow', 'a shadow is none · soft · hard');
  if (skin.titles !== undefined && !['plain', 'band', 'tab'].includes(skin.titles as string)) fail('/board/skin/titles', 'a title is drawn plain · band · tab');
  // A title in a band or a tab is written in the paper's colour on the ink: a transparent paper leaves it no colour to be written in.
  if ((skin.titles === 'band' || skin.titles === 'tab') && isObj(skin.palette) && typeof skin.palette.paper === 'string' && skin.palette.paper.trim().toLowerCase() === 'transparent') {
    fail('/board/skin/titles', `a "${skin.titles}" title is written in the paper's colour on the ink — a transparent paper leaves it unreadable; give the palette an opaque paper, or draw the titles plain`);
  }
  if (skin.density !== undefined && !['regular', 'compact'].includes(skin.density as string)) fail('/board/skin/density', 'a density is regular · compact');
  if (skin.looks !== undefined) checkLooks(skin.looks);
  if (skin.numerals !== undefined) checkNumerals(skin.numerals, '/board/skin/numerals', 'the big figures');
  // The skin's values are written into the widgets' CSS: a colour is a colour and a font a list of names — never a url or a rule.
  if (isObj(skin.palette)) {
    for (const key of PALETTE_KEYS) {
      const colour = skin.palette[key];
      if (colour !== undefined && !isSkinColor(colour)) fail(`/board/skin/palette/${key}`, `a palette colour is a colour — ${DRAWING_COLOR_FORMS.replace(', "transparent" or "none"', ' or "transparent"')}`);
    }
  }
  for (const key of ['font', 'display', 'mono'] as const) {
    if (skin[key] !== undefined && !isFontStack(skin[key])) fail(`/board/skin/${key}`, 'a font is family names separated by commas — "Noto Sans KR", serif — not a url, a function or a rule');
  }
  // ── web fonts ── a font the board loads once; its family is then a name a skin's font stack or an element's CSS can use.
  if (head.fonts !== undefined) {
    if (!Array.isArray(head.fonts)) fail('/board/fonts', FONT_FORMS);
    else {
      if (head.fonts.length > MAX_FONTS) fail('/board/fonts', `a board loads at most ${MAX_FONTS} fonts — each is a request the viewer makes before it draws`);
      head.fonts.forEach((font: unknown, i) => {
        const at = `/board/fonts/${i}`;
        if (!isObj(font)) return fail(at, FONT_FORMS);
        for (const key of Object.keys(font)) if (!['family', 'src', 'weight', 'style'].includes(key)) fail(`${at}/${key}`, `a font has no "${key}" — it has family, src, weight, style`);
        if (typeof font.family !== 'string' || !FONT_FAMILY.test(font.family) || font.family.trim() === '') {
          fail(`${at}/family`, 'a family is one name — "Noto Sans KR" — in letters, digits, spaces, dots, hyphens or underscores: no comma, quote, url or rule');
        }
        if (typeof font.src !== 'string' || !FONT_SRC.test(font.src)) {
          fail(`${at}/src`, "a font's src is an https:// address or an inline data:font/woff2;base64,… URL (woff2 · woff · ttf · otf) — nothing else loads");
        } else if (font.src.startsWith('data:') && font.src.length > MAX_INLINE_FONT) {
          fail(`${at}/src`, `an inline font over ${MAX_INLINE_FONT.toLocaleString('en-US')} characters is too large to carry in the board — host it at an https:// address (a large CJK font especially)`);
        } else if (font.src.length > 2048 && !font.src.startsWith('data:')) fail(`${at}/src`, 'an address is at most 2,048 characters');
        if (font.weight !== undefined && !(isNum(font.weight) && Number.isInteger(font.weight) && font.weight >= 100 && font.weight <= 900)) fail(`${at}/weight`, 'a weight is a whole number from 100 to 900 — 400 regular, 700 bold');
        if (font.style !== undefined && font.style !== 'normal' && font.style !== 'italic') fail(`${at}/style`, 'a style is normal · italic');
      });
    }
  }
  if (skin.radius !== undefined && !(isNum(skin.radius) && skin.radius >= 0)) fail('/board/skin/radius', 'a radius is a number of pixels, 0 or more');
  // A frame with square corners draws no radius: said, so a board that rounds its cards is not left wondering why the corners stayed square.
  if (isNum(skin.radius) && skin.radius > 0 && typeof skin.frame === 'string' && SQUARE_FRAMES.includes(skin.frame)) {
    issues.push({ at: '/board/skin/radius', message: `a "${skin.frame}" frame has square corners — the radius changes nothing under it; use another frame, or leave the radius out`, hint: true });
  }

  // ── statuses ──
  const statuses = isObj(board.statuses) ? board.statuses : {};
  for (const [name, s] of Object.entries(statuses)) {
    const at = `/statuses/${name}`;
    if (!isObj(s) || !(TONES as readonly unknown[]).includes(s.tone)) fail(`${at}/tone`, `${isObj(s) && s.tone !== undefined ? `"${String(s.tone)}" is not a tone` : 'a status needs a "tone"'} — use ${TONES.join(' · ')}`);
    if (isObj(s) && s.emphasis !== undefined && !(EMPHASES as readonly unknown[]).includes(s.emphasis)) {
      fail(`${at}/emphasis`, `"${String(s.emphasis)}" is not an emphasis — use ${EMPHASES.join(' · ')}`);
    }
  }

  /** A word a state maps to: a status the board declares, or a tone. */
  const isStatus = (name: unknown) => typeof name === 'string' && (name in statuses || (TONES as readonly string[]).includes(name));
  const statusHint = () => (Object.keys(statuses).length > 0
    ? `declare it under /statuses (${list(Object.keys(statuses))}) or use a tone`
    : `declare it under /statuses or use a tone — ${TONES.join(' · ')}`);

  /**
   * A mapping, in one of its two forms: a map of raw values (`"*"` for anything else), or bands of numbers starting
   * with the word below the first number. For a state, every word is a status.
   */
  const checkMapping = (m: unknown, at: string, what: 'state' | 'names') => {
    // A state read against the clock: bands over the seconds from now to a time field's value.
    if (what === 'state' && isObj(m) && Array.isArray(m.relative)) {
      if (Object.keys(m).length !== 1) fail(at, 'a relative state is { "relative": ["past", -60, "now", 60, "next"] } — bands of the seconds from now to the time; nothing beside "relative"');
      else checkMapping(m.relative, `${at}/relative`, 'state');
      return;
    }
    const word = (w: unknown, wordAt: string) => {
      // a name may be empty: the value is then shown with no words — a link's label left off for the value that is normal
      if (typeof w !== 'string' || (w === '' && what === 'state')) fail(wordAt, what === 'state' ? 'a state maps to a status name (a string) — a map is { "<value>": "<status>", "*": "<status>" }; when the value already is a status name, write "state": "raw"' : 'a name is a word, or "" for no words');
      else if (what === 'state' && !isStatus(w)) fail(wordAt, `no status "${w}" — ${statusHint()}`);
    };
    if (Array.isArray(m)) {
      if (typeof m[0] === 'number') { fail(at, `bands start with the word below the first number — ["ok", ${m[0]}, "warn"], not [${m[0]}, "ok", …]`); return; }
      if (m.length < 3 || m.length % 2 === 0) { fail(at, 'bands are [word, number, word, …] — a word, then a number and the word from it up'); return; }
      m.forEach((v, i) => {
        if (i % 2 === 0) word(v, `${at}/${i}`);
        else if (!isNum(v)) fail(`${at}/${i}`, 'a number comes before each word after the first');
        else if (i > 1 && isNum(m[i - 2]) && v <= (m[i - 2] as number)) fail(`${at}/${i}`, 'the numbers of bands go up');
      });
    } else if (isObj(m)) {
      if (Object.keys(m).length === 0) fail(at, 'a map names raw values: { "<raw>": "<word>", "*": "<anything else>" }');
      for (const [raw, w] of Object.entries(m)) word(w, `${at}/${raw}`);
    } else {
      fail(at, what === 'state'
        ? 'a state is "raw" (the value is a status), a map { "<raw>": "<status>", "*": … }, bands ["ok", 1, "warn", …] or, for a time, { "relative": ["past", -60, "now", 60, "next"] }'
        : 'names are a map { "<raw>": "<word>", "*": … } or bands ["low", 30, "high"]');
    }
  };

  // ── data ──
  /** How a value is written — a field's `format`, a part's own, a chart axis's. The widgets show what they do not read as the plain value, without a word. */
  const checkFormat = (format: unknown, at: string) => {
    if (typeof format !== 'string') { fail(at, 'a format is a string, as the widgets write values: "number:1", "percent", "time" …'); return; }
    // The widgets read these words and plain number codes (digits, thousands, `%`: `#,##0.0`). Any other code (colours, sections, literals)
    // is read only in an app that imports the widget library's components entry, which a board cannot see.
    if (/^(number|compact|currency|percent|date|datetime|time|bytes)(:.*)?$/.test(format) || /^[0#]+(?:,[0#]+)*(?:\.[0#]*)?%?$/.test(format)) return;
    if (/[0#]/.test(format)) {
      issues.push({ at, message: `"${format}" is a spreadsheet number code with more than digits, thousands and % — it is read only where the app imports "@iyulab/u-widgets/components"; elsewhere the value is shown as the source wrote it. A word needs no import: "number:1", "percent:1" (73 is written 73%)`, hint: true });
    } else fail(at, `"${format}" is not a format the widgets read — number · compact · currency · percent · date · datetime · time · bytes (digits after a colon: "number:1"), or a number code such as "#,##0.0"`);
  };

  const data = isObj(board.data) ? board.data : {};
  for (const [name, q] of Object.entries(data)) {
    const at = `/data/${name}`;
    if (!isObj(q)) { fail(at, 'a data read is an object: { "from", "path", … }'); continue; }
    if (typeof q.from !== 'string' || q.from === '') fail(`${at}/from`, 'a data read needs "from": the connector');
    const byRef = 'ref' in q;
    if (byRef) {
      // An adapter that is not an HTTP connector answers one item, and says itself how current it is.
      if (q.path !== undefined) fail(`${at}/path`, 'a data read is either asked a "path" (an HTTP connector) or given a "ref" (another adapter) — not both');
      for (const k of ['list', 'key', 'members', 'where', 'time', 'answerTime', 'fresh', 'now', 'zone', 'pivot']) {
        if (q[k] !== undefined) fail(`${at}/${k}`, `a "ref" read answers one item and says itself how current it is — "${k}" belongs to a "path" read`);
      }
    } else if (typeof q.path !== 'string' || !q.path.startsWith('/')) fail(`${at}/path`, 'a data read needs "path": the request, starting with "/" — or "ref" for an adapter that is not an HTTP connector');
    if (q.key !== undefined && q.list === undefined) fail(`${at}/key`, 'a "key" names the items of a "list" — give the list too');
    if (q.members !== undefined && !byRef) {
      const m = q.members;
      if (m !== true && !(isObj(m) && typeof m.value === 'string' && m.value !== '')) fail(`${at}/members`, '"members" is true — each member of the object is an item — or { "value": "<field>" } when the members are plain values, naming the field each goes in');
      else if (q.list === undefined || q.key === undefined) fail(`${at}/members`, '"members" reads the object at "list" as items named by "key" — give both: "list" where the object is ("" for the whole answer), "key" the field its names go in');
      else if (q.pivot !== undefined) fail(`${at}/pivot`, '"members" makes a list of an object and "pivot" one item of a list — an object keyed by names is one item already: leave out "members", "key" and "pivot", and read its names as fields');
      else if (isObj(m) && m.value === q.key) fail(`${at}/members/value`, `"${String(q.key)}" holds each member's name — name another field for its value`);
    }
    if (q.pivot !== undefined) {
      const p = q.pivot;
      if (!isObj(p) || typeof p.key !== 'string' || typeof p.value !== 'string') fail(`${at}/pivot`, '"pivot" is { "key": "<field naming each row>", "value": "<field holding its value>" }');
      else if (q.list === undefined) fail(`${at}/pivot`, '"pivot" reads the rows of a "list" as one item — give the list too');
      else if (q.key !== undefined) fail(`${at}/key`, 'a pivoted list is one item, not items named by a "key" — leave "key" out');
    }
    // A field's name, not a pointer: "/observedAt" reads a field named "/observedAt", which no item has.
    if (q.time !== undefined && (typeof q.time !== 'string' || q.time.startsWith('/'))) {
      const name = typeof q.time === 'string' ? q.time.slice(1) : 'observedAt';
      fail(`${at}/time`, `"time" names the field holding when the source observed the item — "${name}", not a JSON Pointer; a field that lives deeper says where with its "at"`);
    }
    if (q.answerTime !== undefined) {
      if (typeof q.answerTime !== 'string' || !q.answerTime.startsWith('/')) fail(`${at}/answerTime`, '"answerTime" is where the answer holds its time, a JSON Pointer starting with "/"');
      else if (q.list === undefined) fail(`${at}/answerTime`, 'without a "list" the answer is the item, and when it was observed is the field "time" names ("time": "<field>") — leave "answerTime" out');
    }
    if (q.where !== undefined) {
      if (!isObj(q.where) || q.list === undefined) fail(`${at}/where`, '"where" keeps the items of a "list" whose fields are what it says: { "field": value }, { "field": { "not": value } } or { "field": { "in": [values] } }');
      else for (const [field, value] of Object.entries(q.where)) {
        if (!isWhereValue(value)) fail(`${at}/where/${field}`, WHERE_VALUE_SAYS);
      }
    }
    if (q.now !== undefined) {
      const now = isObj(q.now) ? q.now : undefined;
      if (!now) fail(`${at}/now`, '"now" is { "delay": seconds, "step": seconds }');
      else {
        if (now.delay !== undefined && !(isNum(now.delay) && now.delay >= 0)) fail(`${at}/now/delay`, '"delay" is the seconds after a time the source has its data (0 or more)');
        if (now.step !== undefined && !(isNum(now.step) && now.step > 0)) fail(`${at}/now/step`, '"step" is how often the source has new data, in seconds (more than 0)');
      }
    }
    if (q.fields !== undefined && !isObj(q.fields)) fail(`${at}/fields`, 'fields are { "<field>": { "label", "unit", "state", … } }');
    for (const [name, f] of Object.entries(isObj(q.fields) ? q.fields : {})) {
      const fieldAt = `${at}/fields/${name}`;
      if (!isObj(f)) { fail(fieldAt, 'a field is an object: { "label", "unit", "format", "names", "state", … }'); continue; }
      if (f.at !== undefined && !(typeof f.at === 'string' && (f.at.startsWith('/') || (byRef && f.at === '')))) {
        fail(`${fieldAt}/at`, byRef ? '"at" is where the value lives in the item, starting with "/" — or "" when the item is the value' : '"at" is where the value lives in an item, starting with "/"');
      }
      if (f.digits !== undefined && !(Number.isInteger(f.digits) && (f.digits as number) >= 0)) fail(`${fieldAt}/digits`, '"digits" is a whole number of decimal places');
      if (f.format !== undefined) checkFormat(f.format, `${fieldAt}/format`);
      if (typeof f.format === 'string' && /^percent\b/.test(f.format) && typeof f.unit === 'string' && /^\s*[%％]\s*$/.test(f.unit)) {
        issues.push({ at: `${fieldAt}/unit`, message: '"percent" writes the % sign itself — the value shows it twice; leave "unit" out', hint: true });
      }
      if (f.state !== undefined && f.state !== 'raw') checkMapping(f.state, `${fieldAt}/state`, 'state');
      if (f.names !== undefined) checkMapping(f.names, `${fieldAt}/names`, 'names');
      if (f.derive !== undefined) {
        const d = isObj(f.derive) ? f.derive : undefined;
        const deriveAt = `${fieldAt}/derive`;
        if (!d) fail(deriveAt, '"derive" is { "op": "count" | "sum" | "min" | "max" | "avg", "field"?, "where"? }');
        else {
          if (!['count', 'sum', 'min', 'max', 'avg'].includes(d.op as string)) fail(`${deriveAt}/op`, '"op" is count, sum, min, max or avg');
          else if (d.op === 'count' && d.field !== undefined) fail(`${deriveAt}/field`, 'a count has no field — it counts the items; to count only some write "where": { "<item field>": value }, and to total a field use "sum"');
          else if (d.op !== 'count' && typeof d.field !== 'string') fail(`${deriveAt}/field`, `a ${String(d.op)} takes "field": the item field the number is read from`);
          if (d.where !== undefined && !(isObj(d.where) && Object.values(d.where).every(isWhereValue))) fail(`${deriveAt}/where`, '"where" is { "<item field>": value }, with { "not": value } or { "in": [values] } for a field that is not equal to, or one of — only the items it says');
          if (q.list === undefined) fail(deriveAt, 'a derived field is computed from the items of a list — this data has no "list"');
          if (f.at !== undefined) fail(`${fieldAt}/at`, 'a derived field is not in the source — leave "at" out');
        }
      }
      if (f.unchanged !== undefined) {
        const u = isObj(f.unchanged) ? f.unchanged : undefined;
        const unchangedAt = `${fieldAt}/unchanged`;
        if (!u) fail(unchangedAt, '"unchanged" is { "limit": seconds } — how long the value may stay the same —, with "since": "<field>" where a field holds when it last changed');
        else {
          if (!(isNum(u.limit) && u.limit > 0)) fail(`${unchangedAt}/limit`, '"limit" is how long the value may stay the same, in seconds (more than 0)');
          for (const k of Object.keys(u)) if (k !== 'since' && k !== 'limit') fail(`${unchangedAt}/${k}`, '"unchanged" is { "since", "limit" }');
          if (byRef) { if (u.since !== undefined) fail(`${unchangedAt}/since`, 'an adapter read by "ref" says itself when a value last changed — leave "since" out'); }
          else if (u.since !== undefined && (typeof u.since !== 'string' || u.since === '' || u.since.startsWith('/'))) fail(`${unchangedAt}/since`, '"since" names the field of the item that holds when the value last changed — left out, the value is judged by what the server reading it has seen');
          else if (u.since !== undefined && u.since === q.time) issues.push({ at: `${unchangedAt}/since`, message: `"${u.since}" is when the source observed the item (its "time"), which moves on while the value stays the same — "since" is when the value last changed`, hint: true });
        }
        if (f.derive !== undefined || f.items !== undefined) fail(unchangedAt, '"unchanged" is about one value the source sends — not a computed field, or a list');
      }
      if (f.key !== undefined) {
        if (typeof f.key !== 'string' || f.key === '') fail(`${fieldAt}/key`, '"key" is the name of the field of the items that names each one');
        else if (f.items === undefined) fail(`${fieldAt}/key`, '"key" names the items of a list this field holds — give "items" too');
        else if (isObj(f.items) && !Object.keys(f.items).includes(f.key) && !Object.values(f.items).some(g => isObj(g) && g.at === `/${f.key}`)) fail(`${fieldAt}/key`, `"${f.key}" is not a field of "items" — declare it there (a key is read from the field the items say it is)`);
      }
      if (f.items !== undefined) {
        if (!isObj(f.items)) { fail(`${fieldAt}/items`, '"items" is { "<field>": { "at", "names", "state" } } — what each field of the items of a list this field holds means'); continue; }
        for (const [key, g] of Object.entries(f.items)) {
          const itemAt = `${fieldAt}/items/${key}`;
          if (!isObj(g)) { fail(itemAt, 'a field is an object: { "at", "names", "state", … }'); continue; }
          if (g.at !== undefined && !(typeof g.at === 'string' && g.at.startsWith('/'))) fail(`${itemAt}/at`, '"at" is where the value lives in the item, starting with "/"');
          if (g.items !== undefined) fail(`${itemAt}/items`, 'items do not nest — a field of an item that holds a list is read by a part of its own');
          if (g.unchanged !== undefined) fail(`${itemAt}/unchanged`, '"unchanged" is read with one value — a row is not marked on its own');
          if (g.key !== undefined) fail(`${itemAt}/key`, 'a "key" is for a field that holds a list — items do not nest'); 
          if (g.state !== undefined && g.state !== 'raw') checkMapping(g.state, `${itemAt}/state`, 'state');
          if (g.names !== undefined) checkMapping(g.names, `${itemAt}/names`, 'names');
        }
      }
    }
  }

  /** The lists inside an item that parts read (`of: "pumps[P1].readings"`), each as a data of its own, by how it is written. */
  const inner: Record<string, Obj> = {};
  /** A data by name, or a list inside an item of one. */
  const readOf = (name: string): unknown => data[name] ?? inner[name];
  /** The name `readOf` knows what an `of` reads by. */
  const readKey = (of: string): string | undefined => {
    const named = readNamed(of);
    return named?.field === undefined ? named?.data : of;
  };

  /** The field a data read declares, by name. */
  const fieldOf = (query: string, name: string): Obj | undefined => {
    const q = readOf(query);
    const fields = isObj(q) && isObj(q.fields) ? q.fields : {};
    return isObj(fields[name]) ? fields[name] : undefined;
  };

  // ── symbols ──
  for (const [name, symbol] of Object.entries(isObj(board.symbols) ? board.symbols : {})) {
    const at = `/symbols/${name}`;
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) fail(at, `a symbol's name is lowercase letters, digits and "-", starting with a letter, at most 40 — not "${name}"`);
    if (!isObj(symbol) || typeof symbol.path !== 'string') fail(`${at}/path`, 'a symbol is { "viewBox"?, "path": "M … Z" } — an SVG path in its own coordinates');
    // Path data only: commands, numbers and separators — nothing that closes the attribute it is drawn into.
    else if (!/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]*$/.test(symbol.path)) fail(`${at}/path`, 'a symbol\u2019s path is SVG path data — commands (M L H V C S Q T A Z), numbers and separators only');
    if (isObj(symbol) && symbol.viewBox !== undefined && (typeof symbol.viewBox !== 'string' || !VIEW_BOX.test(symbol.viewBox))) {
      fail(`${at}/viewBox`, 'a viewBox is four numbers — "0 0 24 24"');
    }
  }

  // ── elements ──
  const elements = isObj(board.elements) ? board.elements : {};
  const lookNames = isObj(skin.looks) ? (skin.looks as Looks) : undefined;
  const statusNames = [...TONES, ...Object.keys(isObj(board.statuses) ? board.statuses : {})];
  const named = new Set([...Object.keys(accentTokens(typeof head.accent === 'string' ? head.accent : undefined)), ...Object.keys(skinTokens(isObj(head.skin) ? (head.skin as ViewSkin) : undefined))]);
  for (const [name, el] of Object.entries(elements)) {
    const at = `/elements/${name}`;
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) fail(at, `an element's name is lowercase letters, digits and "-", starting with a letter, at most 40 — not "${name}"`);
    else if (name.startsWith('u-board-')) fail(at, `"u-board-" names U-Board's own drawings — name "${name}" otherwise`);
    const drawn = isObj(el) && typeof el.template === 'string';
    const run = isObj(el) && typeof el.script === 'string';
    if (!isObj(el) || drawn === run) {
      fail(`${at}/template`, 'an element has a "template" — markup with {{prop}} holes — or a "script" run in a sandboxed frame, one of them');
      continue;
    }
    const props = isObj(el.props) ? el.props : {};
    for (const [prop, type] of Object.entries(props)) {
      if (!PROP_TYPES.includes(type as string)) fail(`${at}/props/${prop}`, `"${String(type)}" is not a prop type — ${PROP_TYPES.join(' · ')}`);
    }
    // Its CSS is held to the markup policy — a template's loads nothing, a script's only from its resources.
    const loads = run && Array.isArray(el.resources) ? el.resources.filter((r): r is string => typeof r === 'string') : [];
    if (el.style !== undefined) {
      if (typeof el.style !== 'string') fail(`${at}/style`, 'an element\u2019s style is a string of CSS');
      else {
        for (const issue of checkStyle(el.style, loads)) fail(`${at}/style`, issue.message);
        // CSS is taken as it is written: a hole in it is no value, and the browser drops the whole declaration without a word.
        const hole = /\{\{[^{}]*\}\}/.exec(el.style);
        if (hole) fail(`${at}/style`, `"${hole[0]}" — holes are filled in the template only; give a tag of the template the value (style="--v: ${hole[0]}") and read it here as var(--v), as in calc(1% * var(--v))`);
        issues.push(...deadFallback(el.style, `${at}/style`, named));
      }
    }
    if (run) {
      // What a script loads is named, and only from an https:// origin.
      // The same rule the renderer and the frame server hold an origin to: lower case, no port, path, query or user.
      if (el.resources !== undefined && !Array.isArray(el.resources)) fail(`${at}/resources`, 'resources are the https:// origins a script loads from — ["https://cdn.example.com"]');
      else (el.resources as unknown[] | undefined)?.forEach((r, i) => {
        if (!isResourceOrigin(r)) fail(`${at}/resources/${i}`, 'an origin is "https://" and a host in lower case with nothing after it — "https://cdn.example.com"');
      });
      continue;
    }
    if (el.resources !== undefined) fail(`${at}/resources`, 'a template element loads nothing — resources are a script element\u2019s');
    if (typeof el.template !== 'string') continue;
    // The markup is read as the renderer reads it: a template that does not parse, or that the markup policy refuses
    // (a script, a frame, an event handler, a URL off the element), is an error here — not something dropped unseen.
    for (const issue of checkTemplateMarkup(el.template, [])) fail(`${at}/template`, issue.message);
    issues.push(...deadFallback(el.template, `${at}/template`, named));
    // Class words are read from the template as it is written: one put together from a value names nothing.
    const classes = classWords(el.template);
    for (const word of classes.words) for (const issue of checkStyle(word, [])) fail(`${at}/template`, `class "${word}": ${issue.message}`);
    const pieced = classes.built.find(word => /^(?:[\w-]+:)*(?:bg|text|border|fill|stroke|from|to|ring|shadow)-\{\{/.test(word));
    if (pieced !== undefined && typeof el.style !== 'string') fail(`${at}/template`, `class "${pieced}" — a class word is not put together from a value; the colour of the status is "tone" (${pieced.replace(/\{\{…\}\}.*$/, 'tone')})`);
    for (const ref of symbolReferences(el.template)) {
      if (ref.includes('{{') || (isObj(board.symbols) && ref in board.symbols) || el.template.includes(`id="${ref}"`) || el.template.includes(`id='${ref}'`)) continue;
      fail(`${at}/template`, `<use href="#${ref}">: no symbol "${ref}" — define it in symbols, or give a part of this template id="${ref}"`);
    }
    const holeIssues = issues.length;
    // A hole is a prop — or, inside a list's section ({{#items}} … {{/items}}), a field of its item or {{.}}, the item
    // itself. Nothing is computed in it.
    let sections = 0;
    for (const m of matchesOf(el.template, HOLE)) {
      const body = m[1]!.split('|')[0]!.trim();
      const hole = body.replace(/^[#/^]/, '').split('.')[0]!;
      const computed = !/^[#/^]?[\w$-]*(\.[\w$-]+)*$|^\.$/.test(body);
      if (body.startsWith('/')) { sections = Math.max(0, sections - 1); continue; }
      const known = hole === '' || hole in props || (sections > 0 && !computed);
      if (computed || !known) {
        fail(`${at}/template`, computed
          ? `"{{${m[1]}}}" — a hole is a prop this element declares (${list(Object.keys(props))}); compute with CSS calc() on a prop, not inside the braces`
          : `"{{${m[1]}}}" — "${hole}" is not a prop this element declares (${list(Object.keys(props))}); declare it in "props" ("${hole}": "string" | "number" | "boolean" | "list" | "object") and give it a value with the part's "bind"`);
      }
      if (body.startsWith('#') || body.startsWith('^')) sections++;
    }
    // A hole said wrong is said above, in the board's words; what else does not parse (a section left open) is said here.
    const parsed = parseTemplate(el.template);
    if (!parsed.ok && issues.length === holeIssues) fail(`${at}/template`, `${parsed.error} (at character ${parsed.offset})`);
  }

  // ── parts, with their presets ──
  const presets = isObj(board.presets) ? board.presets : {};
  const parts = isObj(board.parts) ? board.parts : {};
  if (!isObj(board.parts)) fail('/parts', 'a board needs "parts": { "<id>": { "as": …, "of": … } }');

  /** A part as drawn: its preset's settings under its own. */
  const resolve = (raw: Obj, at: string): Obj => {
    if (raw.use === undefined) return raw;
    const preset = typeof raw.use === 'string' ? presets[raw.use] : undefined;
    if (!isObj(preset)) { fail(`${at}/use`, `no preset "${String(raw.use)}" — presets: ${list(Object.keys(presets))}`); return raw; }
    // A preset is not built on another preset: its `use` would be lost under the part's own and the part would end up with no "as".
    if (preset.use !== undefined) {
      fail(`/presets/${String(raw.use)}/use`, `a preset does not use another preset — write what "${String(preset.use)}" gives into "${String(raw.use)}", or let the part use "${String(preset.use)}" and add its own options`);
      const under = typeof preset.use === 'string' ? presets[preset.use] : undefined;
      return { ...(isObj(under) ? under : {}), ...preset, ...raw };
    }
    return { ...preset, ...raw };
  };

  /** Parts by id as the layout addresses them; an `each` part stands for its items. */
  const ids = new Map<string, { at: string; part: Obj }>();
  /**
   * A part, and the data it reads: its own `of` or `each`, else its group's (`group.reads`). What a part reads is a
   * data name, `null` when it reads none, or `undefined` when its `of` or `each` is wrong — already reported, so the
   * checks that build on it are skipped rather than reporting the same mistake again.
   */
  const checkPart = (raw: unknown, at: string, group?: { reads: string | null | undefined; one: string | undefined }): Obj | undefined => {
    if (!isObj(raw)) { fail(at, 'a part is an object: { "as": …, "of": … }'); return undefined; }
    const part = resolve(raw, at);
    if (part.each !== undefined && part.of !== undefined) fail(`${at}/of`, 'a part with "each" takes its items from "each" — leave "of" out');
    const ofData = part.of !== undefined ? checkOf(part.of, `${at}/of`) : undefined;
    // `each` with a pointer ("/assets") makes the part per item of a list inside the item its group is made for.
    const insideEach = typeof part.each === 'string' && part.each.startsWith('/');
    if (insideEach && !group) fail(`${at}/each`, `"each": "${String(part.each)}" is a pointer into the item of the group the part is in — it is for a part inside a group`);
    if (part.each !== undefined && !insideEach) {
      const q = typeof part.each === 'string' ? data[part.each] : undefined;
      if (!isObj(q)) fail(`${at}/each`, `no data "${String(part.each)}" — data: ${list(Object.keys(data))}`);
      else if (q.list === undefined) fail(`${at}/each`, `"each" makes a part per item of a "list" — "${String(part.each)}" has none`);
      else if (q.pivot !== undefined) fail(`${at}/each`, `"${String(part.each)}" is pivoted into one item — there is one, not one per row`);
    }
    const reads = part.of !== undefined ? ofData
      : part.each !== undefined ? (typeof part.each === 'string' && isObj(data[part.each]) ? part.each : undefined)
        : group ? group.reads : null;
    if (part.as === undefined) { fail(at, 'a part needs "as" (or a preset that gives it)'); return part; }
    const kind = typeof part.as === 'string' ? partKind(part.as) : undefined;
    if (!kind) {
      const word = typeof part.as === 'string' ? boardWordFor(part.as) : undefined;
      fail(`${at}/as`, word
        ? `a board writes "${word}" for the widget library's "${String(part.as)}" — "as": "${word}"`
        : `unknown kind "${String(part.as)}" — one of ${PART_KINDS.map(k => k.kind).join(', ')}`);
      return part;
    }
    if (kind.of === 'needs' && reads === null) {
      fail(`${at}/of`, `a ${kind.kind} shows data — give "of": "<data>" or "<data>[<key>]"`);
    }
    if (kind.of === 'no' && (part.of !== undefined || part.each !== undefined)) fail(`${at}/of`, `a ${kind.kind} reads no data — leave "of" out`);
    // How the part's read is one item, when it is: its own "of" or "each", else its group's. A read of its own is judged by itself.
    const one = part.of !== undefined ? pickedItem(part.of) : part.each !== undefined ? itemPerPart(part.each) : group?.one;
    if (one !== undefined && typeof reads === 'string' && drawsRows(kind.kind)) {
      const key = part.of === undefined && part.each !== undefined ? 'each' : 'of';
      fail(`${at}/${key}`, `${one}, and a ${kind.kind} draws rows — it would draw nothing. Read the data ("of": "${reads}") and keep the rows you want with the data's "where"; a stat, a stat list or a status card shows one item`);
    }
    checkShown(part, kind.kind, at, reads);
    if ((COLOUR_ONLY_KINDS.includes(kind.kind) || kind.kind === 'table') && typeof reads === 'string') checkEmphasisDrawn(part, kind.kind, at, reads);
    // A row is not marked on its own, so a limit on a field of it would look checked and is not.
    if (drawsRows(kind.kind) && typeof reads === 'string') {
      const limited = (Array.isArray(part.show) ? part.show : [part.show]).filter(name => typeof name === 'string' && fieldOf(reads, name)?.unchanged !== undefined);
      if (limited.length > 0) issues.push({ at: `${at}/show`, message: `a ${kind.kind} marks the list as a whole, not a value in it — the "unchanged" of ${limited.map(n => `"${String(n)}"`).join(', ')} is judged where a part reads one item`, hint: true });
    }
    checkTexts(part, at, reads);
    if (kind.kind === 'header') checkHeaderOptions(part, at, reads);
    checkOptions(raw, part, kind, at);
    checkKeyAsField(part, kind.kind, at, reads);
    if (VALUE_AXIS_KINDS.has(kind.kind)) {
      checkChartValues(part, at, reads);
      checkStack(part, at);
    }
    checkChartStates(part, kind.kind, at, reads);
    if (kind.kind === 'status-card' && part.meter !== undefined) checkMeter(part.meter, `${at}/meter`);
    // `highlight` marks one item out from the others like it, apart from its status: a boolean field of the item the part reads.
    // `dim` is its opposite — the same field, and while it is true the part is drawn faded.
    for (const word of ['highlight', 'dim'] as const) {
      if (part[word] === undefined) continue;
      const wholeList = part.each === undefined && typeof part.of === 'string' && !/\[[^\]]+\]$/.test(part.of);
      if (typeof part[word] !== 'string') fail(`${at}/${word}`, `"${word}" names a boolean field of the item the part reads`);
      else if (kind.of === 'no' || kind.kind === 'group') fail(`${at}/${word}`, `a ${kind.kind} marks no item — "${word}" is for a part that reads one item`);
      else if (wholeList || reads === null) fail(`${at}/${word}`, `"${word}" marks one item — the part reads one: "of": "<data>[<key>]", or "each"`);
    }
    // `empty` is about a list with no items: false leaves the part out, words stand in its place. It says nothing on a part that reads one item.
    if (part.empty !== undefined) {
      const read = typeof reads === 'string' ? readOf(reads) : undefined;
      const words = part.empty === true || (typeof part.empty === 'string' && part.empty.trim() !== '');
      if (part.empty !== false && !words) fail(`${at}/empty`, '"empty" is what the part is while its list has no items — false (left out), words to show in its place ("No alarms"), or true (the usual words)');
      else if (kind.kind === 'group') fail(`${at}/empty`, 'a group reads for the parts in it — give "empty" to the part that shows the list');
      else if (part.each !== undefined) fail(`${at}/empty`, 'a part made per item is not made where there is none — leave "empty" out');
      else if (one !== undefined || !isObj(read) || read.list === undefined || read.pivot !== undefined) fail(`${at}/empty`, '"empty" is about a list with no items — the part reads one: "of": "<data>"');
      else if (words && !saysEmpty(kind)) fail(`${at}/empty`, `a ${kind.kind} shows no words for a list with no items — "empty": false leaves it out then`);
      else if (typeof part.empty === 'string' && /\{\{/.test(part.empty)) fail(`${at}/empty`, 'the words for a list with no items read no field — there is no item to read one from; a text takes {{$variable}} only');
    }
    if (kind.kind === 'marker' && part.labelAt !== undefined && !MARKER_SIDES.includes(part.labelAt as string)) fail(`${at}/labelAt`, `"labelAt" is the side of the point its words go — ${MARKER_SIDES.join(' · ')} (auto: the side its links leave free)`);
    // A marker that draws a symbol puts its words under the symbol; the side a point's words go (`labelAt`) is for the others.
    if (kind.kind === 'marker' && part.symbol !== undefined && part.labelAt !== undefined) issues.push({ at: `${at}/labelAt`, message: `a marker that draws a symbol puts its words under the symbol — "labelAt" is the side of a point's words (the other markers), and changes nothing on it`, hint: true });
    if (kind.kind === 'marker' && part.shape !== undefined && !MARKER_SHAPES.includes(part.shape as string)) fail(`${at}/shape`, `"shape" is how the point is drawn — ${MARKER_SHAPES.join(' · ')} (a drawing of the board's own is "symbol")`);
    checkStyleOptions(part, kind.kind, at);
    if (kind.kind === 'stat' && part.trend !== undefined && typeof part.trend !== 'string') fail(`${at}/trend`, '"trend" names a field of the item holding its recent values, a list of numbers');
    if (kind.kind === 'stat' && part.change !== undefined && typeof part.change !== 'string') fail(`${at}/change`, '"change" names a field of the item holding how much the value moved, a number — its unit is that field’s');
    if (kind.kind === 'stat' && part.polarity !== undefined) {
      if (!POLARITIES.includes(part.polarity as string)) fail(`${at}/polarity`, `"polarity" is whether a rise is good — ${POLARITIES.join(' · ')}`);
      else if (part.change === undefined) fail(`${at}/polarity`, '"polarity" colours the change — name the field that holds it with "change"');
    }
    // A `state` option names the field whose state colours the rows (or the card): it needs a state to give.
    if (part.state !== undefined && kind.own.includes('state')) {
      if (typeof part.state !== 'string') fail(`${at}/state`, '"state" names a field of what the part reads');
      else if (typeof reads === 'string' && fieldOf(reads, part.state)?.state === undefined) {
        fail(`${at}/state`, noStateMessage(part.state, reads, 'the field that colours the rows'));
      }
    }
    if (kind.kind === 'group') checkGroup(part, at, reads, one);
    if (kind.kind === 'element') checkElementPart(part, at, reads);
    return part;
  };

  /**
   * The kinds that draw from the fields `show` names and nothing without them (a status card also from its `state` and `meter`): a
   * part of one with none is drawn empty — a stat as "[object Object]", a gauge as "NaN" — and nothing else in the board says why.
   * (A table, a list and a status grid take their columns, lines and cells from the data when `show` is left out; a card, a list or a bar
   * list with a title is a titled frame and says what it is.)
   */
  const checkShown = (part: Obj, kind: string, at: string, reads: string | null | undefined) => {
    if (part.show !== undefined && !(Array.isArray(part.show) && part.show.length === 0)) {
      // Nothing to read the field from: the part would be drawn empty.
      if (reads === null && partKind(kind)?.of === 'may') fail(`${at}/show`, `"show" names a field, but this part reads no data — give "of": "<data>" or "<data>[<key>]"${kind === 'label' ? ', or write the words as its "title"' : ''}`);
      return;
    }
    // A card with a `state` or a `meter` draws its status and its meter from them, with no reading to `show`.
    if (kind === 'status-card' && (part.state !== undefined || part.meter !== undefined)) return;
    const one = kind === 'stat' || kind === 'gauge';
    if (!one && kind !== 'stat-list' && kind !== 'status-card' && !(kind === 'bar-list' && part.value === undefined)) return;
    // A card, a list or a bar list with a title and nothing else is a titled frame — the skeleton of a window, a panel, a button: it
    // draws what it says. (A stat or a gauge with no field is not: it draws "[object Object]" or "NaN".)
    if (!one && typeof part.title === 'string' && part.title.trim() !== '') return;
    if (reads === null || reads === undefined) return;
    fail(`${at}/show`, one
      ? `a ${kind} shows one field of what it reads — give "show": "<field>"`
      : kind === 'bar-list'
        ? 'a bar-list draws a bar for a field of each item — give "show": "<field>" (or "value": "<field>"), or a "title" (a titled frame); without any it draws nothing'
        : kind === 'status-card'
          ? 'a status-card shows the fields "show" names, the status of its "state" and its "meter" — give at least one, or a "title" (a card with only a title is a titled frame); without any it draws nothing'
          : 'a stat-list shows the fields "show" names — give "show": ["<field>", …], or a "title" (a list with only a title is a titled frame); without any it draws nothing');
  };

  /** The words of a state rule — a map of raw values (`"*"` for anything else), bands of numbers between the words, or a relative one. */
  const statusWordsOf = (rule: unknown): string[] => {
    if (Array.isArray(rule)) return rule.filter((w, i) => i % 2 === 0 && typeof w === 'string') as string[];
    if (!isObj(rule)) return [];
    if (Array.isArray(rule.relative)) return statusWordsOf(rule.relative);
    return Object.values(rule).filter((w): w is string => typeof w === 'string');
  };

  /**
   * A part of a kind that draws a state's colour and none of its emphasis, showing a field whose state maps to a status that has one: the
   * second channel the board gave that status — a hatch, an inverted block, a blink — is not drawn on it, and nothing says so.
   */
  const checkEmphasisDrawn = (part: Obj, kind: string, at: string, reads: string) => {
    const named = (['show', 'state', 'value'] as const).flatMap(key => (Array.isArray(part[key]) ? part[key] as unknown[] : [part[key]]).map(name => [key, name] as const));
    for (const [key, name] of named) {
      if (typeof name !== 'string') continue;
      // A table draws a status's emphasis on a row — its `state` — and the colour of a column's state on the cell.
      if (kind === 'table' && (key === 'state' || name === part.state)) continue;
      const rule = fieldOf(reads, name)?.state;
      for (const word of statusWordsOf(rule)) {
        const status = statuses[word];
        if (!isObj(status) || status.emphasis === undefined) continue;
        issues.push({ at: `${at}/${key}`, message: kind === 'table'
          ? `a table draws the state of the column "${name}" in its cells by their colour only — the "${String(status.emphasis)}" of the status "${word}" is drawn on a row: name the field as the table's "state"`
          : `a ${kind} shows "${name}"'s state by its colour only — the "${String(status.emphasis)}" of the status "${word}" is drawn on a stat, a status card, a table row, a status grid or a marker, not on this`, hint: true });
        return;
      }
    }
  };

  /**
   * A status card's meter: a field's name, or `{ "field", "min"?, "max"?, "form"? }` — an end of the range is a number, or the
   * name of a field of what the part reads (a capacity), as a gauge's `max` is — with `max` above `min` when both are numbers.
   */
  const checkMeter = (meter: unknown, at: string) => {
    if (typeof meter === 'string') return;
    const shape = 'a meter is "<field>" or { "field": "<field>", "min"?, "max"?, "form"?: "bar" | "segments" | "ring" }';
    if (!isObj(meter) || typeof meter.field !== 'string') { fail(at, shape); return; }
    for (const key of Object.keys(meter)) if (!['field', 'min', 'max', 'form'].includes(key)) fail(`${at}/${key}`, shape);
    for (const key of ['min', 'max'] as const) {
      const end = meter[key];
      if (end === undefined || isNum(end) || (typeof end === 'string' && end !== '')) continue;
      fail(`${at}/${key}`, `"${key}" is a number, or the name of a field of what the part reads`);
    }
    if (isNum(meter.min) || isNum(meter.max)) {
      const min = isNum(meter.min) ? meter.min : meter.min === undefined ? 0 : null;
      const max = isNum(meter.max) ? meter.max : meter.max === undefined ? 100 : null;
      if (min !== null && max !== null && max <= min) fail(`${at}/max`, `a meter’s max is above its min (${min})`);
    }
    if (meter.form !== undefined && !['bar', 'segments', 'ring'].includes(meter.form as string)) fail(`${at}/form`, 'a meter’s form is "bar", "segments" or "ring"');
  };

  /** Preset options already reported — a preset many parts use is reported once. */
  const reportedPresetOptions = new Set<string>();
  /**
   * Every other key of a part is an option of its kind: one the board reads itself, or one the widget takes. A key
   * neither knows would be dropped without a word. A preset's key is reported at the preset.
   */
  const checkOptions = (raw: Obj, part: Obj, kind: PartKind, at: string) => {
    // A part a widget draws may name its own frame and title style, over the skin's (`frame` · `titles`); a part the board draws itself has none.
    const known = new Set([...PART_FIELDS, ...kind.own, ...kind.options, ...(kind.widget !== undefined ? PART_LOOK : [])]);
    const unknown = Object.keys(part).filter(key => !known.has(key));
    if (kind.widget !== undefined) {
      const looks: Array<[string, readonly string[]]> = [['frame', [...FRAMES, 'none']], ['titles', TITLE_STYLES]];
      for (const [key, words] of looks) {
        const value = part[key];
        if (value === undefined || (typeof value === 'string' && words.includes(value))) continue;
        const keyAt = key in raw ? `${at}/${key}` : `/presets/${String(raw.use)}/${key}`;
        if (!(key in raw)) {
          if (reportedPresetOptions.has(keyAt)) continue;
          reportedPresetOptions.add(keyAt);
        }
        fail(keyAt, `"${String(value)}" is not a ${key} of a ${kind.kind} — ${words.join(' · ')}`);
      }
      // A band or a tab is the widget host's drawing of the title it draws: a kind that draws its own title is left plain, said.
      if ((part.titles === 'band' || part.titles === 'tab') && OWN_TITLE_KINDS.includes(kind.kind)) {
        const keyAt = 'titles' in raw ? `${at}/titles` : `/presets/${String(raw.use)}/titles`;
        if ('titles' in raw || !reportedPresetOptions.has(keyAt)) {
          if (!('titles' in raw)) reportedPresetOptions.add(keyAt);
          issues.push({ at: keyAt, message: `a ${kind.kind} draws its own title, so a "${part.titles}" title changes nothing on it — the band and the tab are drawn around the title of a stat list, table, list, bar list, status grid or chart`, hint: true });
        }
      }
    }
    // An option the widget lets only some words through: another would be drawn the widget's default way, without a word.
    for (const [key, words] of Object.entries(kind.choices ?? {})) {
      const value = part[key];
      if (typeof value !== 'string' || words.includes(value)) continue;
      const keyAt = key in raw ? `${at}/${key}` : `/presets/${String(raw.use)}/${key}`;
      if (!(key in raw)) {
        if (reportedPresetOptions.has(keyAt)) continue;
        reportedPresetOptions.add(keyAt);
      }
      fail(keyAt, `"${value}" is not a ${key} of a ${kind.kind} — ${words.join(' · ')}`);
    }
    for (const key of ['format', 'xFormat', 'yFormat']) {
      if (part[key] === undefined || !kind.options.includes(key)) continue;
      const keyAt = key in raw ? `${at}/${key}` : `/presets/${String(raw.use)}/${key}`;
      if (!(key in raw)) {
        if (reportedPresetOptions.has(keyAt)) continue;
        reportedPresetOptions.add(keyAt);
      }
      checkFormat(part[key], keyAt);
    }
    // An option that is a list of settings (a chart's `referenceLines`): a list of objects that carry only the fields the widget reads. A field it
    // does not know is dropped by the chart without a sign (an ECharts-shaped `yAxis` or `lineStyle` on a reference line), and an object where
    // the list goes stops the chart — it draws nothing, on a board that was accepted.
    for (const [key, fields] of Object.entries(kind.lists ?? {})) {
      const value = part[key];
      if (value === undefined) continue;
      const keyAt = key in raw ? `${at}/${key}` : `/presets/${String(raw.use)}/${key}`;
      if (!(key in raw)) {
        if (reportedPresetOptions.has(keyAt)) continue;
        reportedPresetOptions.add(keyAt);
      }
      const takes = Object.keys(fields).join(', ');
      if (!Array.isArray(value)) { fail(keyAt, `"${key}" is a list of objects, one per item — [{ ${takes} }, …]`); continue; }
      value.forEach((item, n) => {
        const itemAt = `${keyAt}/${n}`;
        if (!isObj(item)) { fail(itemAt, `an item of "${key}" is an object — { ${takes} }`); return; }
        const own = key === 'referenceLines' ? checkLineRead(item, itemAt) : [];
        for (const [field, v] of Object.entries(item)) {
          if (own.includes(field)) continue;
          const spec = fields[field];
          if (!spec) { fail(`${itemAt}/${field}`, `"${field}" is not a field of an item of "${key}" — it takes ${takes}`); continue; }
          const problem = settingProblem(v, spec);
          if (problem) fail(`${itemAt}/${field}`, `"${field}" ${problem}`);
        }
      });
    }
    if (unknown.length === 0) return;
    const options = [...kind.own, ...kind.options];
    const offered = options.length === 0 ? `a ${kind.kind} takes no options` : `options of a ${kind.kind}: ${list(options, 24)}`;
    for (const key of unknown) {
      const keyAt = key in raw ? `${at}/${key}` : `/presets/${String(raw.use)}/${key}`;
      if (!(key in raw)) {
        if (reportedPresetOptions.has(keyAt)) continue;
        reportedPresetOptions.add(keyAt);
      }
      const word = Object.entries(kind.stands ?? {}).find(([, widgetWord]) => widgetWord === key)?.[0];
      // A chart takes no `max` / `min`: the end of its value axis is the chart library's own setting, reached through `echarts`.
      const axisEnd = (key === 'max' || key === 'min') && VALUE_AXIS_KINDS.has(kind.kind)
        ? `the end of a ${kind.kind}'s value axis is set through "echarts": { "yAxis": { "${key}": … } } ("xAxis" for a horizontal bar); `
        : '';
      // `size` is [width, height] — of a group's canvas or a placed box; how large a heading or a text is, is `scale`.
      const sizeWord = key === 'size' && kind.own.includes('scale')
        ? `"size" is [width, height]; how large a ${kind.kind === 'header' ? 'heading' : 'text'} is, is "scale" — ${Object.keys(NUMERAL_SCALES).join(' · ')}`
        : undefined;
      // `where` narrows a data's list; a part reads what its data holds.
      const whereWord = key === 'where'
        ? '"where" narrows the list of a data, not a part — put it on the data ("data": { "<name>": { …, "where": { "<field>": "<value>" } } }) and let the part read that data'
        : undefined;
      // A label's fixed words are its title.
      const wordsOf = kind.kind === 'label' && ['text', 'label', 'content', 'value'].includes(key)
        ? `the words of a label are its "title" ("title": "…", or "title": "{{<field>}}" with "of")`
        : undefined;
      fail(keyAt, sizeWord ?? whereWord ?? wordsOf ?? (word !== undefined ? `"${key}" is the widget's name for it — a ${kind.kind} writes "${word}"` : `"${key}" is not an option — ${axisEnd}${offered}`));
    }
  };

  /** A reference line that reads its value — `"of"` a data and `"value": { "field" }`. The fields of it checked here. */
  const checkLineRead = (line: Obj, at: string): readonly string[] => {
    const named = isObj(line.value) ? line.value : undefined;
    if (line.of === undefined && named === undefined) return [];
    if (line.of === undefined) fail(`${at}/of`, 'a line whose value is a field says of which data — "of": "<data>[<key>]" for one line, "<data>" for one per item');
    else if (named === undefined) fail(`${at}/value`, 'a line that reads a data names the field its value is — "value": { "field": "<field>" }');
    const reads = line.of === undefined ? undefined : checkOf(line.of, `${at}/of`);
    if (named !== undefined && (typeof named.field !== 'string' || named.field === '' || Object.keys(named).length > 1)) fail(`${at}/value`, 'the value of a line is written as it is, or read: { "field": "<field>" }');
    checkTexts(line, at, reads);
    const field = typeof reads === 'string' && named !== undefined && typeof named.field === 'string' ? fieldOf(reads, named.field) : undefined;
    if (field?.derive !== undefined && pickedItem(line.of) !== undefined) fail(`${at}/of`, `"${String(named!.field)}" is computed from the items of "${String(reads)}" — read it from the list: "of": "${String(reads)}"`);
    if (field?.derive !== undefined && typeof line.label === 'string' && line.label.includes('{{')) fail(`${at}/label`, 'a line computed over a list has no item to take its label from — write the words');
    return ['of', 'value'];
  };

  /** `{{field}}` in a part's title, kicker, subtitle or note, or a link's label names a field of what it reads, or `{{key}}` its item's key. */
  const checkTexts = (holder: Obj, at: string, reads: string | null | undefined) => {
    for (const prop of ['title', 'label', 'kicker', 'subtitle', 'note'] as const) {
      const text = holder[prop];
      if (typeof text !== 'string') {
        if (prop === 'subtitle' && text !== undefined) fail(`${at}/subtitle`, '"subtitle" is a text, a line under the title');
        continue;
      }
      // A hole left open would be shown as it is written.
      if (text.replace(HOLE, '').includes('{{')) fail(`${at}/${prop}`, `"${text}" opens a {{ it does not close — write {{field}}`);
      for (const m of matchesOf(text, HOLE)) {
        const name = m[1]!.trim();
        if (!/^[\w.-]+$/.test(name)) fail(`${at}/${prop}`, `"{{${m[1]}}}" — write {{field}} with a field name, or {{key}} for the item's key`);
        else if (reads === null) fail(`${at}/${prop}`, `"{{${name}}}" reads a field, but this reads no data — give "of"`);
      }
    }
  };

  /**
   * The settings that style a part rather than choose what it shows — each a word, never a size in pixels or a colour code: a
   * heading's or a text's `scale`, the `ink` a text is drawn in, a text's `face`, the colour of a header's kicker, and the
   * `numerals` of the figures in a stat, a card or a list.
   */
  const checkStyleOptions = (part: Obj, kind: string, at: string) => {
    const scales = Object.keys(NUMERAL_SCALES);
    if ((kind === 'header' || kind === 'label') && part.scale !== undefined && !scales.includes(part.scale as string)) {
      fail(`${at}/scale`, `"scale" is how large the ${kind === 'header' ? 'heading' : 'text'} is — ${scales.join(' · ')}`);
    }
    if (kind === 'header' && part.kickerInk !== undefined && !['muted', 'accent'].includes(part.kickerInk as string)) {
      fail(`${at}/kickerInk`, '"kickerInk" is the colour of the line above the heading — muted · accent (the board\'s accent colour)');
    }
    if (kind === 'label') {
      if (part.ink !== undefined && !['text', 'muted', 'accent'].includes(part.ink as string)) fail(`${at}/ink`, '"ink" is the colour of the text — text · muted · accent (the board\'s accent colour); a status colours it over this');
      if (part.face !== undefined && !['plain', 'pill'].includes(part.face as string)) fail(`${at}/face`, '"face" is the surface under the text — plain · pill');
    }
    if (part.numerals !== undefined && (kind === 'stat' || kind === 'list' || kind === 'status-card' || kind === 'stat-list')) {
      checkNumerals(part.numerals, `${at}/numerals`, kind === 'stat' ? 'the headline figure' : kind === 'list' ? 'the values at the end of a row and its time' : kind === 'stat-list' ? 'the values of the list' : 'the readings of the card');
    }
  };

  /**
   * `"key"` written where an option names a field of each item — a bar list's `label`, a list's `primary`: `key` is not a field,
   * and the part draws nothing for it. Said as advice naming the field that does name the items. Not an error: an item may have a
   * field that is called "key".
   */
  const checkKeyAsField = (part: Obj, kind: string, at: string, reads: string | null | undefined) => {
    const options = KEY_FIELD_OPTIONS[kind];
    if (options === undefined || typeof reads !== 'string') return;
    // `{{field}}` written where a field's name goes: a template is for a title or a note, an option that names a field takes the name
    // itself, and a part given a template finds no field by that name and draws no row. A refusal, not advice — it cannot draw.
    for (const option of options) {
      const value = part[option];
      const hole = typeof value === 'string' ? /^\{\{\s*([\w.-]+)\s*\}\}$/.exec(value)?.[1] : undefined;
      if (hole !== undefined) {
        const q0 = readOf(reads);
        const keyName = isObj(q0) && typeof q0.key === 'string' && q0.key !== '' ? q0.key : undefined;
        const name = hole === 'key' && keyName !== undefined ? keyName : hole;
        fail(`${at}/${option}`, `"${String(value)}" is a template, not a field — "${option}" names a field of each item: write "${name}", without the braces${hole === 'key' ? ` (the items of "${reads}" are named by ${keyName !== undefined ? `their "${keyName}" field` : 'their key'})` : ''}`);
      }
    }
    const q = readOf(reads);
    const keyField = isObj(q) && typeof q.key === 'string' && q.key !== '' && q.key !== 'key' ? q.key : undefined;
    if (keyField === undefined || fieldOf(reads, 'key') !== undefined) return;
    for (const option of options) {
      if (part[option] === 'key') {
        issues.push({ at: `${at}/${option}`, message: `"key" is not a field — "${option}" names a field of each item, and the items of "${reads}" are named by their "${keyField}" field: write "${keyField}"`, hint: true });
      }
    }
  };

  /** A chart stacks its series. One that has a single one draws the rows side by side, a category repeated for each of its groups — advice. */
  const checkStack = (part: Obj, at: string) => {
    const y = typeof part.y === 'string' ? [part.y] : part.y;
    if (part.stack !== true || part.color !== undefined || !Array.isArray(y) || y.length !== 1) return;
    issues.push({ at: `${at}/stack`, message: '"stack" piles one series on another, and this chart has one — for a list with a row per category and group, "color" names the field of the groups ("color": "region"); else name several fields in "y", or leave "stack" out', hint: true });
  };

  /** Bars and points take the colour of their field's state in a chart of one series. With several, colour says which series — advice. */
  const checkChartStates = (part: Obj, kind: string, at: string, reads: string | null | undefined) => {
    if (typeof reads !== 'string' || !STATE_MARK_KINDS.has(kind) || !tellsSeriesApart(kind, part)) return;
    const stated = [part.y].flat().filter((y): y is string => typeof y === 'string' && fieldOf(reads, y)?.state !== undefined);
    if (stated.length === 0) return;
    issues.push({
      at: `${at}/y`,
      message: `${stated.map(n => `"${n}"`).join(', ')} ${stated.length > 1 ? 'have' : 'has'} a state, and this chart does not show it — its colours tell the series apart. A chart of that field alone is drawn in its statuses' colours, and so is a table`,
      hint: true,
    });
  };

  /**
   * A chart writes its value axis one way. Fields that write their values differently leave it plain numbers — advice, since the chart
   * is drawn; a chart that gives a series an axis of its own (`yAxisIndex`) has said which values stand apart.
   */
  const checkChartValues = (part: Obj, at: string, reads: string | null | undefined) => {
    if (typeof reads !== 'string' || !Array.isArray(part.y)) return;
    if (Array.isArray(part.series) && part.series.some(s => isObj(s) && s.yAxisIndex !== undefined)) return;
    const names = part.y.filter((y): y is string => typeof y === 'string');
    const unsettled = unsettledValues(names.map(y => fieldOf(reads, y) ?? {}), part);
    if (unsettled.length === 0) return;
    issues.push({
      at: `${at}/y`,
      message: `${names.map(n => `"${n}"`).join(', ')} do not declare the same ${unsettled.map(u => (u === 'format' ? 'format (or digits)' : u)).join(' and ')}, and a chart writes one value axis — it stays plain numbers: ${unsettled.map(u => (u === 'format' ? `give the part "${part.horizontal ? 'xFormat' : 'yFormat'}"` : 'give it "unit"')).join(' and ')}, or draw values of different kinds in charts of their own`,
      hint: true,
    });
  };

  /**
   * A header's `clock` is on or off — it does not read a field. Said as advice, not a refusal: the board is valid, it just draws
   * no clock where the author meant a field.
   */
  const checkHeaderOptions = (part: Obj, at: string, reads: string | null | undefined) => {
    if (part.clock !== undefined && typeof part.clock !== 'boolean') {
      issues.push({ at: `${at}/clock`, message: '"clock" is true (the time of day) — it does not read a field; leave it out, or name the field in "time" (or "date")', hint: true });
    }
    // `time` and `date` are the data's time: a field of what the header reads, shown as the time and the date of it; `since`
    // is the same time as how long ago it was.
    for (const key of ['time', 'date', 'since'] as const) {
      const field = part[key];
      if (field === undefined) continue;
      if (typeof field !== 'string' || field === '') fail(`${at}/${key}`, `"${key}" names a field of what the header reads — ${key === 'since' ? 'the time the data gives, shown as how long ago' : `the ${key} the data gives`}, as a text like 2026-11-02T14:10:00Z`);
      else if (reads === null) fail(`${at}/${key}`, `"${key}" reads a field, but this header reads no data — give "of": "<data>" or "<data>[<key>]"`);
    }
  };

  /** A part drawn by one of the board's elements: fixed `props`, and `bind` — a field, its status or its tone. */
  const checkElementPart = (part: Obj, at: string, reads: string | null | undefined) => {
    const name = part.element;
    const el = typeof name === 'string' ? elements[name] : undefined;
    if (!isObj(el)) { fail(`${at}/element`, `no element "${String(name)}" — elements: ${list(Object.keys(elements))}; define it under "elements": { "${String(name)}": { "template": "<div>{{text}}</div>", "props": { "text": "string" } } } — in the same patch as the part, since a refused patch leaves nothing behind`); return; }
    const declared = isObj(el.props) ? el.props : {};
    const holes = `props: ${list(Object.keys(declared))}`;
    for (const [key, value] of Object.entries(isObj(part.props) ? part.props : {})) {
      if (!(key in declared)) { fail(`${at}/props/${key}`, `"${String(name)}" has no prop "${key}" — ${holes}`); continue; }
      const type = declared[key];
      const fits = type === 'number' ? isNum(value) : type === 'string' ? typeof value === 'string' : type === 'boolean' ? typeof value === 'boolean'
        : type === 'list' ? Array.isArray(value) : type === 'object' ? isObj(value) : true;
      if (!fits) {
        // A prop that is already bound and still written in props: the value there is the prop's declared type taken for a value — nothing to fix but to leave it out.
        if (isObj(part.bind) && key in part.bind) fail(`${at}/props/${key}`, `"${key}" is bound in "bind" — the data fills it, so remove it from props (props hold only fixed values; ${JSON.stringify(value)} is not a ${String(type)})`);
        else fail(`${at}/props/${key}`, `"${key}" is a ${String(type)} — ${JSON.stringify(value)} is not one; props hold a fixed value — one read from data is bound: "bind": { "${key}": "<field>" }`);
      }
    }
    checkDrawnStatus(part, el, at, reads);
    if (part.bind === undefined) return;
    if (!isObj(part.bind)) { fail(`${at}/bind`, 'bind is { "<prop>": "<field>" | "<field>.status" | "<field>.tone" }'); return; }
    if (reads === null) { fail(`${at}/of`, 'a part that binds props reads data — give "of"'); return; }
    if (reads === undefined) return;
    for (const [prop, ref] of Object.entries(part.bind)) {
      const bindAt = `${at}/bind/${prop}`;
      if (!(prop in declared)) { fail(bindAt, `"${String(name)}" has no prop "${prop}" — ${holes}`); continue; }
      // A number is a fixed value, not a field — a field's name starts with a letter.
      if (typeof ref === 'number' || (typeof ref === 'string' && /^-?\d+(\.\d+)?$/.test(ref))) {
        fail(bindAt, `"${String(ref)}" is a fixed value — it goes in "props"; "bind" names a field of "${reads}"`);
        continue;
      }
      const m = typeof ref === 'string' ? /^([\w-]+)(?:\.(status|tone))?$/.exec(ref) : null;
      if (!m) {
        // "<other data>.<field>": a part reads one data — its own "of" (or its group's).
        const other = typeof ref === 'string' ? /^([\w-]+)(?:\[[^\]]*\])?\.([\w-]+)/.exec(ref) : null;
        fail(bindAt, other && other[1] !== reads && other[1]! in data
          ? `"${String(ref)}" reads "${other[1]}", but this part reads "${reads}" — a part binds only fields of what it reads; show "${other[1]}" with a part of its own (in a group they sit together)`
          : typeof ref === 'string' && /[{}\s]/.test(ref)
            ? `"${ref}" — "bind" names one field of "${reads}" ("<field>", "<field>.status" or "<field>.tone"); to show two fields in one text, give the element a prop for each and bind each of them`
            : `"${String(ref)}" — write a field of "${reads}", "<field>.status" or "<field>.tone"`);
        continue;
      }
      // The whole list is no item: a field of its items has no value there, unless it is computed from them or says where it lives.
      const query = readOf(reads);
      const field = isObj(query) && isObj(query.fields) ? query.fields[m[1]!] : undefined;
      if (part.of === reads && isObj(query) && query.list !== undefined && query.pivot === undefined && !(isObj(field) && (field.derive !== undefined || field.at !== undefined))) {
        fail(bindAt, `"${reads}" is a list, and "${m[1]!}" a field of one item of it — one element per item: "each": "${reads}" in place of "of"; the whole list in one element: a read of the same path with no "list", and the field that holds the list bound to a "list" prop`);
        continue;
      }
      if (m[2] && fieldOf(reads, m[1]!)?.state === undefined) fail(bindAt, noStateMessage(m[1]!, reads, `its ${m[2]}`));
    }
  };

  /** An element drawn by the status it is in needs one: the field `state` names, or the only one it shows — or has — with a state. */
  const checkDrawnStatus = (part: Obj, el: Obj, at: string, reads: string | null | undefined) => {
    if (reads === undefined || !drawsStatus(el as { template?: string; style?: string }, lookNames, statusNames)) return;
    const bound = isObj(part.bind) ? [...new Set(Object.values(part.bind).filter((r): r is string => typeof r === 'string').map(r => r.split('.')[0]!))] : [];
    const query = reads === null ? undefined : readOf(reads);
    const known = isObj(query) && isObj(query.fields) ? query.fields : {};
    // The items of a list it is bound to may have the status instead: it is then drawn by theirs.
    if (bound.some(name => { const f = known[name]; return isObj(f) && isObj(f.items) && Object.values(f.items).some(i => isObj(i) && i.state !== undefined); })) return;
    if (part.state !== undefined) return;
    const stateful = (names: string[]) => names.filter(n => isObj(known[n]) && (known[n] as Obj).state !== undefined);
    const { field, among } = statusField(undefined, stateful(bound), stateful(Object.keys(known)));
    if (field !== undefined) return;
    if (among.length > 1) fail(`${at}/state`, `the element is drawn by its status ("tone", or a word for one status), and ${list([...among])} each have one — say which: "state": "${among[0]!}"`);
    else issues.push({ at, message: `the element is drawn by its status ("tone", or a word for one status), and nothing it reads has one — it is drawn in no status; give a field of its data a "state"`, hint: true });
  };

  /** The data an `of` reads, when it names one. */
  const checkOf = (of: unknown, at: string): string | undefined => {
    const named = typeof of === 'string' ? readNamed(of) : undefined;
    if (!named) {
      const slash = typeof of === 'string' ? of.indexOf('/') : -1;
      fail(at, slash > 0
        ? `an item of data is written "${(of as string).slice(0, slash)}[${(of as string).slice(slash + 1)}]" — "/" is only in the ids of parts "each" makes`
        : typeof of === 'string' && /^[\w-]+\.[\w-]+$/.test(of)
          ? `"${of}" names a list inside no item — pick the item first, "${of.replace('.', '[<key>].')}"; a list beside the items is a read of its own, with "list"`
          : `"${String(of)}" is not "<data>", "<data>[<key>]" or "<data>[<key>].<field>"`);
      return undefined;
    }
    const { data: name, item, field } = named;
    const q = data[name];
    if (!isObj(q)) { fail(at, `no data "${name}" — data: ${list(Object.keys(data))}`); return undefined; }
    if (item !== undefined && q.list === undefined) { fail(at, `"${name}" has no "list", so it has no items to name — ${field === undefined ? `write "${name}"` : `the list its answer holds is a read of its own, with "list": "/${field}"`}`); return field === undefined ? name : undefined; }
    if (item !== undefined && q.pivot !== undefined) { fail(at, `"${name}" is pivoted into one item — write "${name}" and name its fields`); return field === undefined ? name : undefined; }
    if (field === undefined) return name;
    // The list a field of the item holds: what its items' fields mean is what the field's "items" say.
    const holder = fieldOf(name, field);
    if (holder === undefined || !isObj(holder.items)) {
      const holders = Object.entries(isObj(q.fields) ? q.fields : {}).filter(([, f]) => isObj(f) && isObj(f.items)).map(([n]) => n);
      fail(at, `"${field}" is not declared as a list the items of "${name}" hold — say what its items' fields mean: "fields": { "${field}": { "items": { "<field>": {} } } }${holders.length > 0 ? ` (declared: ${list(holders)})` : ''}`);
      return undefined;
    }
    if (holder.key !== undefined && q.key === undefined) fail(at, `"${field}" names its items by a "key", and "${name}" has none — give "${name}" a "key" too`);
    inner[of as string] = { list: holder.at ?? `/${field}`, fields: holder.items, ...(holder.key !== undefined ? { key: holder.key } : {}) };
    return of as string;
  };

  /** A read that is one item, said as a message says it — or `undefined` when it is rows, or cannot be told (a pointer into the list
   *  inside a group's item). A picked item and an item of keyed data carry their key, so neither is a set of columns a chart could read. */
  const pickedItem = (of: unknown): string | undefined => (typeof of === 'string' && /^[\w-]+\[[^\]]+\]$/.test(of) ? `"${of}" is one item` : undefined);
  const itemPerPart = (each: unknown): string | undefined => {
    const query = typeof each === 'string' ? data[each] : undefined;
    return isObj(query) && query.key !== undefined ? `"each": "${String(each)}" gives one item at a time` : undefined;
  };

  /** A group: its parts, each placed on its own small canvas, reading what the group reads unless they name their own. */
  const checkGroup = (group: Obj, at: string, reads: string | null | undefined, one: string | undefined) => {
    if (!isSize(group.size) && !(group.size === undefined && groupReach(group) !== undefined)) {
      fail(`${at}/size`, group.size === undefined ? 'a group needs "size": [width, height] — or a box [x, y, width, height] for every part, which sizes the canvas as far as they reach' : typeof group.size === 'string' ? '"size" of a group is [width, height] — how large a heading or a text is, is "scale" on a header or a label' : 'a group needs "size": [width, height]');
    }
    const inner = isObj(group.parts) ? group.parts : undefined;
    if (!inner) { fail(`${at}/parts`, 'a group needs "parts": { "<id>": <part>, … } — the parts drawn together, written out here (a list of ids draws nothing), each placed in the group\'s "place"'); return; }
    const place = isObj(group.place) ? group.place : {};
    const madePerItem = new Set<string>();
    if (!isObj(group.place)) fail(`${at}/place`, 'a group needs "place": { "<part>": [x, y, width?, height?] } on its own canvas');
    for (const [id, raw] of Object.entries(inner)) {
      const innerAt = `${at}/parts/${id}`;
      if (id.includes('/')) fail(innerAt, `a part id has no "/" — "/" joins a group and its parts ("<group>/${id.replace(/\//g, '-')}")`);
      const part = checkPart(raw, innerAt, { reads, one });
      const insideEach = typeof part?.each === 'string' && part.each.startsWith('/');
      if (part?.each !== undefined && !insideEach) fail(`${innerAt}/each`, 'a part inside a group is one part — repeat the group with "each" instead, or "each": "/<list in the item of the group>" for one per item of a list inside it; a part made per item of a list of the data goes on the board canvas, placed there by a rule at the panel: "<part>": { "flow": { "at": [x, y], "cell": [w, h], "columns": n } }');
      if (insideEach) madePerItem.add(id);
      if (!(id in place)) fail(innerAt, `"${id}" is not placed in the group — put it in its "place", or remove it`);
    }
    for (const [id, p] of Object.entries(place)) {
      if (!(id in inner)) fail(`${at}/place/${id}`, `no part "${id}" in the group — its parts: ${list(Object.keys(inner))}`);
      else if (madePerItem.has(id)) {
        // Placed by the place of each item in its list: { "0": [x, y, w, h], … } — or by the items' fields (`at`).
        const byFields = isObj(p) && Array.isArray(p.at);
        if (!isObj(p)) fail(`${at}/place/${id}`, 'a part made per item of a list is placed by item: { "0": [x, y, width?, height?], … } — an item is named by its place in the list — or by the fields of its items: { "at": [x, y], … }');
        else if (!byFields) for (const [key, one] of Object.entries(p)) if (!isPlace(one)) fail(`${at}/place/${id}/${key}`, `a place is [x, y] or [x, y, width, height] — "${key}" is read as the key of an item; to lay every item out by a rule, write { "flow": { "at": [x, y], "cell": [width, height], "columns": n, "gap": [across, down] } }`);
      } else if (!isPlace(p)) fail(`${at}/place/${id}`, 'a place is [x, y] or [x, y, width, height]');
    }
    checkShapes(group.shapes, `${at}/shapes`, reads);
    checkLinks(group.links, `${at}/links`, id => id in inner, reads);
  };

  /** Shapes on a canvas: a box (with a label), a text at a point, a line through points, or a path. */
  /** A `{{field}}` in a text that reads none is drawn as it is written. */
  const adviseHoles = (text: string, at: string, why: string, known: readonly string[] = []) => {
    const holes = [...new Set(matchesOf(text, HOLE).filter(m => !m[1]!.trim().startsWith('$') && !known.includes(m[1]!.trim())).map(m => m[0]))];
    if (holes.length > 0) issues.push({ at, message: `${holes.join(', ')} ${holes.length > 1 ? 'are' : 'is'} drawn as written: ${why}. Show a value with a part that reads it — a "label" with "of"`, hint: true });
  };
  /** Boxes written as two corners — [left, top, right, bottom] — reach far past the canvas and over one another; read as corners, they fit it. */
  const adviseCorners = (shapes: unknown, at: string, size: unknown) => {
    if (!isObj(shapes) || !isSize(size)) return;
    const [width, height] = size as [number, number];
    const boxes = Object.entries(shapes).flatMap(([id, s]) => (isObj(s) && Array.isArray(s.box) && s.box.length === 4 && s.box.every(isNum) ? [[id, s.box as [number, number, number, number]] as const] : []));
    const past = boxes.find(([, [x, y, w, h]]) => x + w > width || y + h > height);
    if (past === undefined || !boxes.every(([, [x, y, w, h]]) => w > x && h > y && w <= width && h <= height)) return;
    const [id, [x, y, w, h]] = past;
    issues.push({ at: `${at}/${id}/box`, message: `a box is [x, y, width, height], and this one reaches past the canvas (${width} × ${height}) — written as two corners it is ${JSON.stringify([x, y, w - x, h - y])}; the other boxes alike`, hint: true });
  };
  const checkShapes = (shapes: unknown, at: string, groupReads?: string | null) => {
    if (shapes === undefined) return;
    if (!isObj(shapes)) { fail(at, 'shapes are { "<id>": { "box" | "text" | "line" | "path", … } }'); return; }
    for (const [id, s] of Object.entries(shapes)) {
      const shapeAt = `${at}/${id}`;
      if (!isObj(s)) { fail(shapeAt, 'a shape is an object'); continue; }
      const forms = ['box', 'text', 'line', 'path'].filter(k => s[k] !== undefined);
      if (forms.length !== 1) { fail(shapeAt, 'a shape is one of a "box", a "text" with "at", a "line" or a "path"'); continue; }
      if (s.box !== undefined && !(Array.isArray(s.box) && s.box.length === 4 && s.box.every(isNum))) fail(`${shapeAt}/box`, 'a box is [x, y, width, height]');
      if (s.text !== undefined && !(Array.isArray(s.at) && s.at.length === 2 && s.at.every(isNum))) fail(`${shapeAt}/at`, 'a text needs "at": [x, y]');
      if (s.line !== undefined && !(Array.isArray(s.line) && s.line.length >= 2 && s.line.every(p => Array.isArray(p) && p.length === 2 && p.every(isNum)))) {
        fail(`${shapeAt}/line`, 'a line is two or more [x, y] points');
      }
      if (s.path !== undefined) {
        if (typeof s.path !== 'string' || /[^MLCQZ0-9.,\s-]/.test(s.path)) fail(`${shapeAt}/path`, 'a path uses absolute M · L · C · Q · Z and numbers only');
        else {
          const nums = s.path.match(/-?\d*\.?\d+/g) ?? [];
          if (nums.length < 4 || nums.length % 2 !== 0) fail(`${shapeAt}/path`, 'a path needs x y pairs');
        }
      }
      if (s.tone !== undefined && !(TONES as readonly unknown[]).includes(s.tone)) fail(`${shapeAt}/tone`, `"${String(s.tone)}" is not a tone — use ${TONES.join(' · ')}`);
      for (const key of ['text', 'label'] as const) {
        if (s[key] !== undefined && typeof s[key] !== 'string') fail(`${shapeAt}/${key}`, `a shape's ${key} is words — a string`);
        else if (typeof s[key] === 'string') adviseHoles(s[key], `${shapeAt}/${key}`, `a shape's ${key} is fixed words`);
      }
      // A box or a path that is filled needs no outline: its width may be 0.
      const fillsInside = s.fill !== undefined && (s.box !== undefined || s.path !== undefined);
      for (const key of ['width', 'size'] as const) {
        if (s[key] === undefined || (isNum(s[key]) && ((s[key] as number) > 0 || (key === 'width' && s[key] === 0 && fillsInside)))) continue;
        fail(`${shapeAt}/${key}`, key === 'width' ? `a shape's width is a number above 0 — or 0, for a box or a path that has a "fill" and no outline` : `a shape's ${key} is a number above 0`);
      }
      if (s.dash !== undefined && typeof s.dash !== 'boolean') fail(`${shapeAt}/dash`, 'dash is true or false');
      if (s.flow !== undefined) {
        if (s.line === undefined && s.path === undefined) fail(`${shapeAt}/flow`, 'something travels along a line or a path — a box and a text have no way to run; leave "flow" out');
        else if (typeof s.flow !== 'boolean' && !(typeof s.flow === 'string' && s.flow !== '')) fail(`${shapeAt}/flow`, 'flow is true — dots travel along the line, in the order of its points — or the name of a field that is true while it flows');
        else if (typeof s.flow === 'string' && s.of === undefined && !groupReads) fail(`${shapeAt}/flow`, 'a flow from a field reads it "of" a data item — give "of" too');
      }
      checkShapeState(s, shapeAt, groupReads);
    }
  };

  /**
   * A box, a line or a path that shows a state: `of` the data item it reads (a shape in a group reads the group's data unless it
   * names its own), `show` the field whose state colours its outline, `fill` — `tone` or `hatch` — how the inside of a box or a
   * path is drawn; a `fill` with no `of` and `show` is drawn in the shape's own tone. A text is drawn as it is; a state is what a
   * field's `state` declares.
   */
  const checkShapeState = (s: Obj, at: string, groupReads?: string | null) => {
    const reading = ['of', 'show', 'fill'].filter(k => s[k] !== undefined);
    if (reading.length === 0) return;
    if (s.text !== undefined) { fail(`${at}/${reading[0]}`, `only a box, a line or a path shows a state — a text is drawn as it is; leave "${reading.join('", "')}" out`); return; }
    if (s.fill !== undefined && s.line !== undefined) { fail(`${at}/fill`, '"fill" is the inside of a box or a path — a line has none; leave it out'); return; }
    const reads = s.of !== undefined ? checkOf(s.of, `${at}/of`) ?? null : groupReads ?? null;
    if (s.of !== undefined && typeof s.of !== 'string') return;
    if (s.fill !== undefined && s.fill !== 'tone' && s.fill !== 'hatch') fail(`${at}/fill`, '"fill" is how the inside of a box or a path that shows a state is drawn — "tone" (filled in its colour) or "hatch" (hatched in it, which reads without colour)');
    if (s.show === undefined) {
      // A fill with no state is the shape's own tone, drawn the same way (`tone`: a tint of it, `hatch`: lines of it).
      if (s.of === undefined && s.fill !== undefined) return;
      if (s.of !== undefined && typeof s.flow !== 'string') fail(`${at}/show`, 'a shape shows the state of a field "of" a data item — give "show": "<field>"');
      return;
    }
    if (typeof s.show !== 'string') { fail(`${at}/show`, '"show" names a field of the item the shape reads'); return; }
    if (reads === null) fail(`${at}/show`, 'a shape shows a field "of" a data item — give "of": "<data>" or "<data>[<key>]"');
    else if (typeof reads === 'string' && fieldOf(reads, s.show)?.state === undefined) {
      fail(`${at}/show`, noStateMessage(String(s.show), reads, 'the field that colours a shape'));
    }
  };

  /** Whether a link end names a part drawn on the canvas whose `here` are the parts it places: a part, an item of an
   *  `each` part, or a part inside a group — not a group itself, which is drawn as its parts. */
  const isEndOn = (here: ReadonlySet<string>) => (end: string): boolean => {
    const [head, ...rest] = end.split('/');
    if (!here.has(head!)) return false;
    const owner = ids.get(head!)?.part;
    if (rest.length === 0) return owner !== undefined && (owner.as !== 'group' || owner.each !== undefined);
    if (!owner || rest.length === 0) return false;
    const innerOf = (p: Obj) => (p.as === 'group' && isObj(p.parts) ? p.parts : {});
    if (owner.each !== undefined) return rest.length === 1 || rest.length === 2 && rest[1]! in innerOf(owner);
    return rest.length === 1 && rest[0]! in innerOf(owner);
  };

  const checkLinks = (links: unknown, at: string, exists: (id: string) => boolean, groupReads?: string | null) => {
    if (links === undefined) return;
    if (!isObj(links)) { fail(at, 'links are { "<id>": { "from", "to" } }'); return; }
    for (const [id, l] of Object.entries(links)) {
      const linkAt = `${at}/${id}`;
      if (!isObj(l)) { fail(linkAt, 'a link is { "from": part, "to": part }'); continue; }
      // A key a link does not have would be stored and never drawn.
      for (const key of Object.keys(l)) if (!(LINK_KEYS as readonly string[]).includes(key)) fail(`${linkAt}/${key}`, `a link has no "${key}" — it has ${LINK_KEYS.join(', ')}`);
      for (const end of ['from', 'to'] as const) {
        if (typeof l[end] !== 'string' || !exists(l[end] as string)) fail(`${linkAt}/${end}`, `no part "${String(l[end])}" to link`);
      }
      // A link inside a group reads the group's data unless it names its own.
      const reads = l.of !== undefined ? checkOf(l.of, `${linkAt}/of`) ?? null : groupReads ?? null;
      if (l.show !== undefined && l.of === undefined && !groupReads) fail(`${linkAt}/show`, 'a link shows a field "of" a data item — give "of" too');
      if (l.tone !== undefined && !(TONES as readonly unknown[]).includes(l.tone)) fail(`${linkAt}/tone`, `"${String(l.tone)}" is not a tone — use ${TONES.join(' · ')}`);
      if (l.route !== undefined && !['straight', 'orthogonal', 'curved'].includes(l.route as string)) fail(`${linkAt}/route`, 'a link\u2019s route is "straight", "orthogonal" or "curved"');
      if (l.width !== undefined && !(isNum(l.width) && l.width > 0)) fail(`${linkAt}/width`, 'a link\u2019s width is a number above 0');
      if (l.label !== undefined && typeof l.label !== 'string') fail(`${linkAt}/label`, 'a link\u2019s label is words — a string, with {{field}} for a value');
      if (l.dash !== undefined && typeof l.dash !== 'boolean') fail(`${linkAt}/dash`, 'dash is true or false');
      if (l.flow !== undefined && typeof l.flow !== 'boolean' && !(typeof l.flow === 'string' && l.flow !== '')) fail(`${linkAt}/flow`, 'flow is true — dots travel along the link, from "from" toward "to" — or the name of a field that is true while it flows');
      else if (typeof l.flow === 'string' && l.of === undefined && !groupReads) fail(`${linkAt}/flow`, 'a flow from a field reads it "of" a data item — give "of" too');
      if (l.weight !== undefined) checkWeight(l, `${linkAt}/weight`, groupReads);
      if (l.arrow !== undefined) checkArrow(l, `${linkAt}/arrow`, groupReads);
      checkTexts(l, linkAt, reads);
    }
  };
  /** A link's width from a field: `{ "field", "bands": [width, number, width, …] }` or `{ "field", "map": { "<raw>": width } }`. */
  const checkWeight = (l: Obj, at: string, groupReads?: string | null) => {
    const w = l.weight;
    const shape = 'a weight is { "field", "bands": [width, number, width, …] } or { "field", "map": { "<raw>": width, "*": width } }';
    if (!isObj(w) || typeof w.field !== 'string' || (w.bands === undefined) === (w.map === undefined)) { fail(at, shape); return; }
    if (l.of === undefined && !groupReads) fail(at, 'a weight reads a field "of" a data item — give "of" too');
    if (w.bands !== undefined) {
      const b = w.bands;
      if (!Array.isArray(b) || b.length < 3 || b.length % 2 === 0) { fail(`${at}/bands`, 'bands are [width, number, width, …] — a width, then a number and the width from it up'); return; }
      b.forEach((v, i) => {
        if (!isNum(v)) fail(`${at}/bands/${i}`, i % 2 === 0 ? 'a width is a number above 0' : 'a number comes before each width after the first');
        else if (i % 2 === 0 && v <= 0) fail(`${at}/bands/${i}`, 'a width is a number above 0');
        else if (i % 2 === 1 && i > 1 && isNum(b[i - 2]) && v <= (b[i - 2] as number)) fail(`${at}/bands/${i}`, 'the numbers of bands go up');
      });
    } else if (!isObj(w.map) || Object.keys(w.map).length === 0) fail(`${at}/map`, shape);
    else for (const [raw, v] of Object.entries(w.map)) if (!isNum(v) || v <= 0) fail(`${at}/map/${raw}`, 'a width is a number above 0');
  };

  /** A link's arrowheads: `"end"` · `"start"` · `"both"`, or from a field — `{ "field", "map" }` or `{ "field", "bands" }`. */
  const checkArrow = (l: Obj, at: string, groupReads?: string | null) => {
    const a = l.arrow;
    const ENDS = ['end', 'start', 'both'];
    if (typeof a === 'string') {
      if (!ENDS.includes(a)) fail(at, `"${a}" is no arrowhead — use "end" (toward "to"), "start" (toward "from") or "both"`);
      return;
    }
    const shape = 'an arrow is "end", "start" or "both" — or { "field", "map": { "<raw>": "end", "*": "none" } } or { "field", "bands": ["start", 0, "end"] }';
    if (!isObj(a) || typeof a.field !== 'string' || (a.bands === undefined) === (a.map === undefined)) { fail(at, shape); return; }
    if (l.of === undefined && !groupReads) fail(at, 'an arrow from a field reads it "of" a data item — give "of" too');
    const isEnds = (v: unknown) => typeof v === 'string' && [...ENDS, 'none'].includes(v);
    const ends = 'the ends are "end", "start", "both" or "none"';
    if (a.bands !== undefined) {
      const b = a.bands;
      if (!Array.isArray(b) || b.length < 3 || b.length % 2 === 0) { fail(`${at}/bands`, 'bands are [ends, number, ends, …] — the ends, then a number and the ends from it up'); return; }
      b.forEach((v, i) => {
        if (i % 2 === 0 && !isEnds(v)) fail(`${at}/bands/${i}`, ends);
        else if (i % 2 === 1 && !isNum(v)) fail(`${at}/bands/${i}`, 'a number comes before each ends after the first');
        else if (i % 2 === 1 && i > 1 && isNum(b[i - 2]) && (v as number) <= (b[i - 2] as number)) fail(`${at}/bands/${i}`, 'the numbers of bands go up');
      });
    } else if (!isObj(a.map) || Object.keys(a.map).length === 0) fail(`${at}/map`, shape);
    else for (const [raw, v] of Object.entries(a.map)) if (!isEnds(v)) fail(`${at}/map/${raw}`, ends);
  };

  for (const [id, raw] of Object.entries(parts)) {
    const at = `/parts/${id}`;
    if (id.includes('/')) fail(at, `a part id has no "/" — "/" is only in the ids of parts "each" makes`);
    const part = checkPart(raw, at);
    if (part) ids.set(id, { at, part });
  }

  // ── layout ──
  const placed = new Set<string>();
  // A part is drawn once, under its own id — an "each" part already makes one per item.
  const twice = (id: string) => ids.get(id)?.part.each !== undefined
    ? `"${id}" is placed twice — an "each" part makes one per item by itself: place it once`
    : `"${id}" is placed twice — a part is placed once; for another like it, add a part (a preset keeps them alike)`;
  const layout = board.layout;
  const checkCanvas = (canvas: Obj, at: string) => {
    if (!isSize(canvas.size)) fail(`${at}/size`, 'a canvas needs "size": [width, height]');
    /** A placed box with a side under `MIN_BOX_SIDE` can hold no part: it draws as a dot. The usual cause is a "size" written as a scale or a ratio ([1, 1]) when it is [width, height] in the canvas's own units. */
    const tooSmall = (w: unknown, h: unknown, boxAt: string, what: string) => {
      if (!isNum(w) || !isNum(h) || (w >= MIN_BOX_SIDE && h >= MIN_BOX_SIDE)) return;
      const canvasSize = isSize(canvas.size) ? ` (this canvas is ${(canvas.size as number[])[0]} × ${(canvas.size as number[])[1]})` : '';
      fail(boxAt, `${what} is ${w} × ${h} canvas units — too small to draw a part in, it shows as a dot; a size is in the canvas's own units${canvasSize}, not a scale or a ratio, and a side is at least ${MIN_BOX_SIDE}`);
    };
    // An image: an https:// address, an inline image, or a path on the site that serves the board — nothing that runs.
    if (canvas.background !== undefined && (typeof canvas.background !== 'string'
      || !/^(https:\/\/\S+|data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]\S*|\/(?!\/)\S*)$/i.test(canvas.background))) {
      fail(`${at}/background`, 'a background is an image — an https:// address, a data:image/… URL, or a path on this site ("/plans/floor-1.png")');
    }
    const place = isObj(canvas.place) ? canvas.place : {};
    if (!isObj(canvas.place)) fail(`${at}/place`, 'a canvas needs "place": { "<part>": [x, y, width?, height?] }');
    /** A part's items placed by their own fields: which fields, what values the canvas's edges stand for, how big. */
    const checkPlaceByFields = (p: Record<string, unknown>, placeAt: string) => {
      for (const key of Object.keys(p)) {
        if (!['at', 'frame', 'matrix', 'size', 'anchor'].includes(key)) fail(`${placeAt}/${key}`, `items placed by their fields take "at", "frame" (or "matrix"), "size" and "anchor" — "${key}" is not one (items are not also placed by hand)`);
      }
      const names = p.at as unknown[];
      if (names.length !== 2) fail(`${placeAt}/at`, '"at" names two fields of an item: [the field holding x, the field holding y]');
      if (p.frame !== undefined) {
        const f = p.frame;
        if (!Array.isArray(f) || f.length !== 4 || !f.every(isNum)) fail(`${placeAt}/frame`, '"frame" is the values at the canvas’s left, top, right and bottom edges: [left, top, right, bottom]');
        else if (f[0] === f[2] || f[1] === f[3]) fail(`${placeAt}/frame`, '"frame" needs different values at the left and right edges, and at the top and bottom');
      }
      if (p.matrix !== undefined) {
        const m = p.matrix;
        if (p.frame !== undefined) fail(`${placeAt}/matrix`, 'a place takes "frame" or "matrix", not both — each says how the fields reach the canvas');
        else if (!Array.isArray(m) || m.length !== 6 || !m.every(isNum)) fail(`${placeAt}/matrix`, '"matrix" is [a, b, c, d, e, f]: an item at (x, y) is at (a·x + c·y + e, b·x + d·y + f) on the canvas');
        else if (m[0]! * m[3]! - m[1]! * m[2]! === 0) fail(`${placeAt}/matrix`, '"matrix" must not flatten the plane onto a line — a·d − b·c is not 0');
      }
      if (p.size !== undefined && !isSize(p.size)) fail(`${placeAt}/size`, '"size" is [width, height], both above 0');
      else if (Array.isArray(p.size)) tooSmall(p.size[0], p.size[1], `${placeAt}/size`, 'a box');
      if (p.anchor !== undefined && !['center', 'left', 'right', 'top', 'bottom'].includes(p.anchor as string)) fail(`${placeAt}/anchor`, '"anchor" is the point of the box the position is: center, left, right, top or bottom');
    };
    /** A part's items placed by a rule: flowing in columns, or grouped by a field into boxes whose items flow. */
    const checkPlaceByFlow = (p: Record<string, unknown>, placeAt: string, query: unknown) => {
      for (const key of Object.keys(p)) {
        if (!['flow', 'by', 'boxes'].includes(key)) fail(`${placeAt}/${key}`, `items placed by a rule take "flow", "by" and "boxes" — "${key}" is not one (items are not also placed by hand)`);
      }
      if (isObj(query) && query.list === undefined) fail(placeAt, `a rule places the items of a list — "${String(query.from ?? '')}" has none`);
      const pair = (v: unknown, min = 0) => Array.isArray(v) && v.length === 2 && v.every(n => isNum(n) && n >= min);
      const columns = (v: unknown, whereAt: string) => {
        if (!(Number.isInteger(v) && (v as number) >= 1)) fail(whereAt, '"columns" is a whole number of columns, 1 or more');
      };
      const flow = p.flow as Obj;
      for (const key of Object.keys(flow)) {
        if (!['at', 'cell', 'gap', 'columns', 'pad'].includes(key)) fail(`${placeAt}/flow/${key}`, `"flow" takes "at", "cell", "gap", "columns" and "pad" — "${key}" is not one`);
      }
      if (!isSize(flow.cell)) fail(`${placeAt}/flow/cell`, '"cell" is the size of one item: [width, height], both above 0');
      else tooSmall((flow.cell as number[])[0], (flow.cell as number[])[1], `${placeAt}/flow/cell`, 'a cell');
      columns(flow.columns, `${placeAt}/flow/columns`);
      if (flow.at !== undefined && !(Array.isArray(flow.at) && flow.at.length === 2 && flow.at.every(isNum))) fail(`${placeAt}/flow/at`, '"at" is where the first item goes: [x, y]');
      if (flow.gap !== undefined && !pair(flow.gap)) fail(`${placeAt}/flow/gap`, '"gap" is the space between items: [across, down], 0 or more');
      if (flow.pad !== undefined && !pair(flow.pad)) fail(`${placeAt}/flow/pad`, '"pad" is the room kept inside a box: [at the sides and bottom, at the top], 0 or more');
      if (p.by === undefined && p.boxes !== undefined) fail(`${placeAt}/boxes`, '"boxes" are the groups of "by" — name the field the items are grouped by: "by": "<field>"');
      if (p.by !== undefined) {
        if (typeof p.by !== 'string' || p.by === '') fail(`${placeAt}/by`, '"by" names a field of the items to group them by');
        if (!isObj(p.boxes)) { fail(placeAt, 'items grouped by a field are drawn in boxes: give "boxes": { "columns": n, "at"?, "gap"?, "cell"?, "label"? }'); return; }
        for (const key of Object.keys(p.boxes)) {
          if (!['at', 'cell', 'gap', 'columns', 'label'].includes(key)) fail(`${placeAt}/boxes/${key}`, `"boxes" takes "at", "cell", "gap", "columns" and "label" — "${key}" is not one`);
        }
        columns(p.boxes.columns, `${placeAt}/boxes/columns`);
        if (p.boxes.at !== undefined && !(Array.isArray(p.boxes.at) && p.boxes.at.length === 2 && p.boxes.at.every(isNum))) fail(`${placeAt}/boxes/at`, '"at" is where the first box goes: [x, y]');
        if (p.boxes.cell !== undefined && !isSize(p.boxes.cell)) fail(`${placeAt}/boxes/cell`, '"cell" is the size of every box: [width, height], both above 0');
        if (p.boxes.gap !== undefined && !pair(p.boxes.gap)) fail(`${placeAt}/boxes/gap`, '"gap" is the space between boxes: [across, down], 0 or more');
        if (p.boxes.label !== undefined && typeof p.boxes.label !== 'string') fail(`${placeAt}/boxes/label`, '"label" is a text; {{key}} is the value the items are grouped by');
        else if (typeof p.boxes.label === 'string') adviseHoles(p.boxes.label, `${placeAt}/boxes/label`, 'a box holds many items, and its label writes only {{key}}, the value they are grouped by', ['key']);
      }
    };
    for (const [id, p] of Object.entries(place)) {
      const placeAt = `${at}/place/${id}`;
      const entry = ids.get(id);
      if (/^cell-[\d-]+$/.test(id)) fail(placeAt, `"${id}" is the name a grid gives a cell — name the part otherwise`);
      if (!entry) {
        const owner = id.includes('/') ? id.slice(0, id.indexOf('/')) : undefined;
        fail(placeAt, owner && ids.get(owner)?.part.each !== undefined
          ? `"${id}" is an item of the "each" part "${owner}" — place it inside it: "${owner}": { "${id.slice(owner.length + 1)}": [x, y, w, h], … }`
          : `no part "${id}" — parts: ${list(ids.keys())}; add "/parts/${id}" in the same patch, or take it out of the layout`);
        continue;
      }
      if (placed.has(id)) fail(placeAt, twice(id));
      placed.add(id);
      if (entry.part.each !== undefined) {
        if (!isObj(p)) { fail(placeAt, `"${id}" makes a part per item — place them inside it: { "<key>": [x, y, w, h], … }`); continue; }
        // Placing items one by one names them — by the key of their data.
        const q = typeof entry.part.each === 'string' ? data[entry.part.each] : undefined;
        if (isObj(q) && q.list !== undefined && q.key === undefined) fail(placeAt, `items placed one by one are named by their "key" — give "${String(entry.part.each)}" a "key", or lay them out in a grid`);
        if (isByFields(p)) checkPlaceByFields(p, placeAt);
        else if (isByRule(p)) checkPlaceByFlow(p, placeAt, q);
        else {
          for (const [key, q] of Object.entries(p)) {
            if (!isPlace(q)) fail(`${placeAt}/${key}`, 'a place is [x, y] or [x, y, width, height]');
            else if ((q as number[]).length === 4) tooSmall((q as number[])[2], (q as number[])[3], `${placeAt}/${key}`, 'a box');
          }
        }
      } else if (!isPlace(p)) {
        fail(placeAt, `"${id}" is not a part with "each", so its place is [x, y, width?, height?]`);
      } else if ((p as number[]).length === 4) tooSmall((p as number[])[2], (p as number[])[3], placeAt, 'a box');
    }
    checkShapes(canvas.shapes, `${at}/shapes`);
    adviseCorners(canvas.shapes, `${at}/shapes`, canvas.size);
    checkLinks(canvas.links, `${at}/links`, isEndOn(new Set(Object.keys(place))));
  };
  const checkGrid = (items: unknown, at: string) => {
    if (!Array.isArray(items)) { fail(at, 'grid items are a list: ["<part>", ["<part>", span], { … }]'); return; }
    items.forEach((item, i) => {
      const itemAt = `${at}/${i}`;
      const name = (id: unknown, idAt: string) => {
        if (typeof id === 'string' && /^cell-[\d-]+$/.test(id)) fail(idAt, `"${id}" is the name a grid gives a cell — name the part otherwise`);
        if (typeof id === 'string' && ids.has(id)) {
          if (placed.has(id)) fail(idAt, twice(id));
          placed.add(id);
        } else fail(idAt, `no part "${String(id)}" — parts: ${list(ids.keys())}; add "/parts/${String(id)}" in the same patch, or take it out of the layout`);
      };
      const span = (s: unknown, spanAt: string) => {
        if (!(Number.isInteger(s) && (s as number) >= 1 && (s as number) <= 12)) fail(spanAt, 'a span is a whole number of the 12 columns, 1 to 12');
      };
      if (typeof item === 'string') name(item, itemAt);
      else if (Array.isArray(item)) {
        if (item.length !== 2 || typeof item[0] !== 'string') {
          // A cell that holds a canvas or a grid is an object: the pair is a part's name and its span, nothing else.
          fail(itemAt, `an item with a span is ["<part>", span]${item.some(isObj) ? ' — a cell holding a canvas or a grid is an object: { "canvas": { … }, "span": n } or { "grid": [ … ], "span": n }; several cells side by side are separate items of the list' : ''}`);
          return;
        }
        name(item[0], `${itemAt}/0`);
        span(item[1], `${itemAt}/1`);
      } else if (isObj(item)) {
        const holds = ['id', 'canvas', 'grid'].filter(k => item[k] !== undefined);
        if (holds.length !== 1) {
          fail(itemAt, item.id !== undefined && holds.length > 1
            ? '"id" names the part a cell holds — a cell holding a canvas or a grid has none: leave "id" out'
            : 'a grid item holds one thing: a part ("id"), a "canvas" or a "grid"');
          return;
        }
        if (item.span !== undefined) span(item.span, `${itemAt}/span`);
        if (item.height !== undefined && !(isNum(item.height) && item.height > 0)) fail(`${itemAt}/height`, 'a height is a number of pixels above 0');
        if (item.grow !== undefined && typeof item.grow !== 'boolean') fail(`${itemAt}/grow`, '"grow" is true — the row takes the height the board leaves free, shared evenly among the rows that grow');
        if (item.scroll !== undefined) {
          if (item.scroll !== 'y' && item.scroll !== 'x') fail(`${itemAt}/scroll`, '"scroll" is "y" — the canvas as wide as the cell, scrolled down — or "x" — as tall as the cell, scrolled across');
          else if (item.canvas === undefined) fail(`${itemAt}/scroll`, '"scroll" is for a cell that holds a canvas — a table and a list scroll by themselves');
          else if (item.height === undefined) fail(itemAt, 'a cell that scrolls says how tall it is: "height": <pixels> (the least it takes, with "grow")');
        }
        if (item.fixed !== undefined) {
          const reach = isObj(item.canvas) && Array.isArray(item.canvas.size) ? item.canvas.size[item.scroll === 'x' ? 0 : 1] : undefined;
          if (item.scroll === undefined) fail(`${itemAt}/fixed`, '"fixed" is what stays while the rest of the canvas is scrolled — it goes with "scroll"');
          else if (!(isNum(item.fixed) && item.fixed > 0 && (!isNum(reach) || item.fixed < reach))) fail(`${itemAt}/fixed`, `"fixed" is how much of the canvas stays, from its ${item.scroll === 'x' ? 'left' : 'top'}, in its own units — above 0 and less than its size`);
        }
        if (item.id !== undefined) name(item.id, `${itemAt}/id`);
        else if (item.canvas !== undefined) {
          if (isObj(item.canvas)) checkCanvas(item.canvas, `${itemAt}/canvas`);
          else fail(`${itemAt}/canvas`, 'a canvas is { "size", "place", … }');
        } else {
          checkGrid(item.grid, `${itemAt}/grid`);
          checkCellRows(item.grid, Number.isInteger(item.span) ? (item.span as number) : 4, `${itemAt}/grid`);
        }
      } else fail(itemAt, 'a grid item is "<part>", ["<part>", span] or an object');
    });
  };
  /**
   * A grid in a cell lays its items out in rows that fill the cell, each item taking whole columns of the board's
   * grid — its span is twelfths of the cell. Unknowable while an `each` part's items are not counted: skipped then.
   */
  const checkCellRows = (items: unknown, cell: number, at: string) => {
    if (!Array.isArray(items)) return;
    const spans: { span: number; at: string }[] = [];
    for (const [i, item] of items.entries()) {
      const id = typeof item === 'string' ? item : Array.isArray(item) ? item[0] : isObj(item) ? item.id : undefined;
      if (typeof id === 'string' && ids.get(id)?.part.each !== undefined) return;
      if (isObj(item) && item.grid !== undefined) { fail(`${at}/${i}/grid`, 'a grid in a grid in a cell is not drawn — lay its items out in the cell’s own rows'); return; }
      const span = Array.isArray(item) ? item[1] : isObj(item) ? item.span ?? 12 : 12;
      if (!Number.isInteger(span)) return;
      spans.push({ span: span as number, at: Array.isArray(item) ? `${at}/${i}/1` : isObj(item) && item.span !== undefined ? `${at}/${i}/span` : `${at}/${i}` });
    }
    let used = 12;
    let rows = 0;
    for (const { span, at: spanAt } of spans) {
      if ((cell * span) % 12 !== 0) fail(spanAt, `in a cell of ${cell} columns a span takes whole columns: one of ${spanSteps(cell)}`);
      if (used + span > 12) {
        if (used < 12) fail(spanAt, `each row of a grid in a cell fills the cell — the row before this item takes ${used} of 12 (inside a cell a span is a twelfth of the cell: a row adds up to 12 — widen an item of that row by ${12 - used}, or add one)`);
        rows++;
        used = 0;
      }
      used += span;
    }
    if (spans.length > 0 && used < 12) fail(`${at}/${items.length - 1}`, `each row of a grid in a cell fills the cell — the last row takes ${used} of 12 (inside a cell a span is a twelfth of the cell: a row adds up to 12 — widen an item of that row by ${12 - used}, or add one)`);
    if (rows > 6) fail(at, `a grid in a cell lays out at most six rows — this one has ${rows}`);
  };

  if (!isObj(layout)) fail('/layout', 'a board needs "layout": { "kind": "canvas" | "grid", … }');
  else if (layout.kind === 'canvas') checkCanvas(layout, '/layout');
  else if (layout.kind === 'grid') checkGrid(layout.items, '/layout/items');
  else fail('/layout/kind', 'layout.kind is "canvas" or "grid"');

  if (isObj(layout)) {
    const how = layout.kind === 'canvas'
      ? (id: string) => ids.get(id)?.part.each !== undefined ? `add "/layout/place/${id}": { "at": ["<x field>", "<y field>"], "frame": [left, top, right, bottom] }` : `add "/layout/place/${id}": [x, y, width, height]`
      : layout.kind === 'grid' ? (id: string) => `add "/layout/items/-": "${id}"` : undefined;
    for (const [id, { at }] of ids) if (!placed.has(id)) fail(at, `"${id}" is not placed — put it in the layout${how ? ` (${how(id)} in the same patch as the part)` : ''}, or remove it`);
  }

  // ── triggers ──
  /** The part a trigger names: one of the board's, or an item of an `each` part (`<part>/<key>`) — or, where `all`
   *  (the event a trigger reacts to), an `each` part by its own id: every one of its items. */
  const targetOf = (id: unknown, at: string, all = false): Obj | undefined => {
    const [head, ...rest] = typeof id === 'string' ? id.split('/') : [];
    const found = head !== undefined ? ids.get(head)?.part : undefined;
    if (found && (found.each === undefined ? rest.length === 0 : all && rest.length === 0 ? true : rest.length === 1 && rest[0] !== '')) return found;
    fail(at, found?.each !== undefined
      ? `"${head}" is a part per item of "${String(found.each)}" — name one item: "${head}/<key>"${all ? ', or the part itself for every item' : ''}`
      : `no part "${String(id)}" — parts: ${list(ids.keys())}`);
    return undefined;
  };
  /** A part's status: of `field`, or of its own state — a status card's, or what its `state` option names. */
  const checkStatusOf = (holder: Obj, at: string, status: unknown, list = false) => {
    const part = targetOf(holder.part, `${at}/part`, !list);
    if (part) {
      const reads = typeof part.of === 'string' ? readKey(part.of) : typeof part.each === 'string' ? part.each : undefined;
      if (holder.field === undefined) {
        if (part.as !== 'status-card' && part.state === undefined) {
          fail(`${at}/field`, `a ${String(part.as)} has no state of its own — say whose state: "field": "<a field of what it reads, with a state>"`);
        }
      } else if (typeof holder.field !== 'string' || reads === undefined || fieldOf(reads, holder.field)?.state === undefined) {
        fail(`${at}/field`, `"${String(holder.field)}" has no "state" in /data/${reads ?? '…'}/fields — a status is a field's state`);
      }
      // A status the field's state never names: the trigger would never run — said, not refused (the map may grow).
      const field = typeof holder.field === 'string' ? holder.field : typeof part.state === 'string' ? part.state : undefined;
      const rule = field !== undefined && reads !== undefined ? fieldOf(reads, field)?.state : undefined;
      const named = Array.isArray(rule) ? rule.filter(v => typeof v === 'string') : isObj(rule) ? Object.values(rule) : undefined;
      for (const name of Array.isArray(status) ? status : [status]) {
        if (named && typeof name === 'string' && isStatus(name) && !named.includes(name)) {
          issues.push({ at: `${at}/status`, message: `"${String(holder.part)}" is never in "${name}" — its "${field}" names: ${[...new Set(named.map(String))].join(', ')}`, hint: true });
        }
      }
    }
    if (Array.isArray(status) && !list) fail(`${at}/status`, 'a part enters or leaves one status at a time — name one; to act on several, add a trigger for each');
    else if (Array.isArray(status) && status.length === 0) fail(`${at}/status`, 'a list of statuses names at least one — the trigger would never run');
    else for (const [i, name] of (Array.isArray(status) ? status : [status]).entries()) {
      if (!isStatus(name)) fail(Array.isArray(status) ? `${at}/status/${i}` : `${at}/status`, `"${String(name)}" is not a status — ${statusHint()}`);
    }
  };
  /** The data whose items a part shows as ones a person can click — the rows of a table or a list, the categories of a chart — or `undefined`
   *  for any other part. */
  const rowsOf = (part: Obj | undefined): string | undefined => {
    if (part === undefined || !showsItems(part) || typeof part.of !== 'string') return undefined;
    const named = readNamed(part.of);
    if (named === undefined || (named.item !== undefined && named.field === undefined)) return undefined;
    const read = readOf(readKey(part.of)!);
    return isObj(read) && read.list !== undefined && read.pivot === undefined ? readKey(part.of) : undefined;
  };
  /** The parts clicks are on whole, and the ones they are on row by row — a click cannot be both. */
  const clicked = { part: new Set<string>(), row: new Set<string>() };
  const triggers = board.triggers;
  if (triggers !== undefined && !Array.isArray(triggers)) fail('/triggers', 'triggers are a list: [{ "on": …, "do": [ … ] }]');
  for (const [i, t] of (Array.isArray(triggers) ? triggers : []).entries()) {
    const at = `/triggers/${i}`;
    if (!isObj(t)) { fail(at, 'a trigger is { "on": { "event": … }, "when"?: …, "do": [ … ] }'); continue; }
    const on = isObj(t.on) ? t.on : undefined;
    if (!on) fail(`${at}/on`, 'a trigger says what it reacts to: "on": { "event": "click" | "element" | "enter" | "leave" | "open", … }');
    else if (on.event === 'click') targetOf(on.part, `${at}/on/part`, true);
    else if (on.event === 'element') {
      targetOf(on.part, `${at}/on/part`, true);
      if (typeof on.name !== 'string' || on.name === '' || on.name.length > 64) fail(`${at}/on/name`, 'an element event is named, 1 to 64 characters: "name": "<the event the element raises>"');
    } else if (on.event === 'enter' || on.event === 'leave') checkStatusOf(on, `${at}/on`, on.status);
    else if (on.event !== 'open') fail(`${at}/on/event`, `"${String(on.event)}" is not an event — click · element · enter · leave · open`);
    if (t.when !== undefined) {
      if (!isObj(t.when)) fail(`${at}/when`, '"when" is { "part", "field"?, "status": "<status>" | [ … ] }');
      else checkStatusOf(t.when, `${at}/when`, t.when.status, true);
    }
    if (!Array.isArray(t.do) || t.do.length === 0) { fail(`${at}/do`, 'a trigger does something: "do": [{ "action": "open-link" | "focus" | "emit" | "go-to-board" | "set-variable", … }]'); continue; }
    for (const [j, a] of t.do.entries()) {
      const actionAt = `${at}/do/${j}`;
      if (!isObj(a)) { fail(actionAt, 'an action is { "action": … }'); continue; }
      // The item an event is about, when the part it names is made per item: {{key}} and {{<field>}} are its.
      const onPart = isObj(on) && typeof on.part === 'string' ? on.part : undefined;
      const eachQuery = onPart !== undefined ? ids.get(onPart.split('/')[0]!)?.part.each : undefined;
      // A click on a table, a list or a chart that holds a field of an item is a click on that item's row or category.
      const rows = isObj(on) && on.event === 'click' && onPart !== undefined ? rowsOf(ids.get(onPart)?.part) : undefined;
      const itemQuery = eachQuery ?? rows;
      const eachItem = itemQuery !== undefined;
      // A hole no field answers would leave every item without what it does, unseen: a field is one the data declares.
      const checkItemHole = (hole: string, where: string) => {
        if (typeof itemQuery !== 'string') return;
        const read = readOf(itemQuery);
        const clickedPart = rows !== undefined ? ids.get(onPart!)!.part : undefined;
        if (clickedPart !== undefined && groupsItems(clickedPart) && hole !== clickedPart.x) {
          fail(where, `"{{${hole}}}" is one item's, and a category of "${onPart}" is several — one of each "${String(clickedPart.color)}". What a click on it hands on is {{${String(clickedPart.x)}}}`);
          return;
        }
        if (hole === 'key' && rows !== undefined && isObj(read) && read.key === undefined) fail(where, `the rows of "${rows}" have no key — name one with "key" on the data, or write a field of the row`);
        if (hole === 'key' || fieldOf(itemQuery, hole) !== undefined) return;
        const declared = isObj(read) && isObj(read.fields) ? Object.keys(read.fields) : [];
        fail(where, `"{{${hole}}}" is not a field of "${itemQuery}" — declare it in /data/${itemQuery}/fields, or write {{key}} (fields: ${declared.length > 0 ? declared.join(', ') : 'none'})`);
      };
      // The markup whose regions raise the event — none for a script element, whose events are its code's and not a person's press.
      const drawnBy = isObj(on) && on.event === 'element' && onPart !== undefined ? elements[String((ids.get(onPart) ?? ids.get(onPart.split('/')[0]!))?.part.element)] : undefined;
      const markup = isObj(drawnBy) && typeof drawnBy.template === 'string' ? drawnBy.template : undefined;
      /** Checks a text that asks for the value of the region pressed. */
      const checkEventValue = (text: string, where: string) => {
        if (matchesOf(text, EVENT_VALUE_HOLE).length === 0) return;
        if (on?.event !== 'element') fail(where, `"{{${EVENT_VALUE}}}" is the value of a region an element marks — "on": { "event": "element", "part": …, "name": … }`);
        else if (drawnBy !== undefined && markup === undefined) fail(where, `"{{${EVENT_VALUE}}}" is the value of a region of a template that is pressed — a script element's event has none; it hands the host a value with ub.emit(name, value)`);
        else if (markup !== undefined && !/\sdata-ub-value\s*=/.test(markup)) fail(where, `no region of the element has a value — write it beside the event: data-ub-event="${String(on.name)}" data-ub-value="{{<field>}}"`);
      };
      /** Checks the holes of a value given to a variable — the item's, when the event is about one — and answers them. */
      const checkValueHoles = (value: string, where: string): string[] => {
        const holes = matchesOf(value, HOLE).map(m => m[1]!.trim());
        checkEventValue(value, where);
        for (const hole of holes) {
          if (hole === EVENT_VALUE) continue;
          if (!eachItem) fail(where, `"{{${hole}}}" is an item's — write the value out, or put the click on ${CLICKED_ITEMS}`);
          else if (!/^[\w.-]+$/.test(hole)) fail(where, `"{{${hole}}}" — write {{key}} for the item's key or {{field}} with a field name`);
          else checkItemHole(hole, where);
        }
        return holes;
      };
      if (a.action === 'open-link') {
        if (typeof a.url === 'string') checkEventValue(a.url, `${actionAt}/url`);
        if (isDataLink(a.url)) {
          const hole = a.url.slice(2, -2).trim();
          if (on?.event !== 'click') fail(`${actionAt}/url`, 'an address from the data opens on a click only — "on": { "event": "click", "part": … }');
          else if (!eachItem) fail(`${actionAt}/url`, `"${a.url}" is an address an item holds — put the click on ${CLICKED_ITEMS}`);
          else checkItemHole(hole, `${actionAt}/url`);
        } else if (!isTriggerLink(a.url)) fail(`${actionAt}/url`, 'a link is an https:// address, a path here ("/…"), or on a click one field of the item that holds an address ("{{<field>}}")');
        else {
          const authority = /^https:\/\/[^/?#]*/.exec(a.url)?.[0] ?? '';
          for (const [, name] of matchesOf(a.url, HOLE)) {
            const hole = name!.trim();
            if (['part', 'status', 'board'].includes(hole)) continue;
            if (hole === EVENT_VALUE) { if (authority.includes('{{')) fail(`${actionAt}/url`, 'a region’s value fills the path, query or fragment of a link — not the address it goes to (the scheme, host and port stay written out)'); }
            else if (!eachItem) fail(`${actionAt}/url`, `a link fills in {{part}}, {{status}} and {{board}} — not {{${name}}}; {{key}} and {{<field>}} are an item's, for a click on ${CLICKED_ITEMS}`);
            else if (!/^[\w.-]+$/.test(hole)) fail(`${actionAt}/url`, `"{{${name}}}" — write {{key}} for the item's key or {{field}} with a field name`);
            else if (authority.includes('{{')) fail(`${actionAt}/url`, 'an item’s value fills the path, query or fragment of a link — not the address it goes to (the scheme, host and port stay written out)');
            else checkItemHole(hole, `${actionAt}/url`);
          }
        }
      } else if (a.action === 'focus') targetOf(a.part, `${actionAt}/part`);
      else if (a.action === 'emit') { if (typeof a.name !== 'string' || a.name === '' || a.name.length > 64) fail(`${actionAt}/name`, 'an event is named, 1 to 64 characters: "name": "<event>"'); }
      else if (a.action === 'go-to-board') {
        if (typeof a.board !== 'string' || a.board === '' || a.board.length > 100) fail(`${actionAt}/board`, '"board" is the id of another board of this workspace');
        // Which variables the other board declares is not known here: a name it does not have is ignored there.
        // This board's own ({{$name}}) are checked where every text of the board is.
        if (a.variables !== undefined && !isObj(a.variables)) fail(`${actionAt}/variables`, '"variables" gives the variables of the board gone to their values, by name: { "line": "{{key}}" }');
        else for (const [name, value] of Object.entries(a.variables ?? {})) {
          const where = `${actionAt}/variables/${name}`;
          if (typeof value !== 'string' || value === '' || value.length > 200) fail(where, 'the value of a variable is text: written out, or {{key}} for the key of the item clicked');
          else checkValueHoles(value.replace(HOLE, (whole, hole: string) => (hole.trim().startsWith('$') ? '' : whole)), where);
        }
      }
      else if (a.action === 'set-variable') {
        // Only a person chooses: a status, the board's opening or an element's code that did would let a board turn its own pages.
        if (on !== undefined && on.event !== 'click' && (on.event !== 'element' || (drawnBy !== undefined && markup === undefined))) fail(actionAt, 'a variable is set by a click on a part, "on": { "event": "click", "part": … }, or by a press on a region a template marks, "on": { "event": "element", "part": …, "name": … }');
        const variables = variablesOf(board);
        const variable = typeof a.variable === 'string' && Object.keys(variables).includes(a.variable) ? variables[a.variable] : undefined;
        if (variable === undefined) fail(`${actionAt}/variable`, `no variable "${String(a.variable)}" — ${Object.keys(variables).length > 0 ? `declared: ${list(Object.keys(variables))}` : 'the board declares none; declare it under /variables'}`);
        if (typeof a.value !== 'string' || a.value === '' || a.value.length > 200) fail(`${actionAt}/value`, '"value" is what the variable becomes, as text: written out, or {{key}} for the key of the item clicked');
        else {
          const holes = checkValueHoles(a.value, `${actionAt}/value`);
          if (holes.length === 0 && variable !== undefined) {
            if (Array.isArray(variable.options) && !variable.options.includes(a.value)) fail(`${actionAt}/value`, `"${a.value}" is not one of the options of "${String(a.variable)}" — ${list(variable.options)}`);
            else if (isFree(variable) && !isValueOfKind(variable.kind!, a.value)) fail(`${actionAt}/value`, `"${a.value}" is not a ${variable.kind} — what "${String(a.variable)}" takes`);
          }
        }
      }
      else fail(`${actionAt}/action`, `"${String(a.action)}" is not an action — open-link · focus · emit · go-to-board · set-variable`);
    }
    // A click that names a field of a row is on the row; one that names none is on the part. A part is one button, or its rows are.
    if (on !== undefined && on.event === 'click' && typeof on.part === 'string') {
      const part = ids.get(on.part)?.part;
      if (rowsOf(part) !== undefined) {
        const texts = t.do.filter(isObj).flatMap(a => [a.url, a.value, ...(isObj(a.variables) ? Object.values(a.variables) : [])]).filter((x): x is string => typeof x === 'string');
        const byRow = texts.some(text => matchesOf(text, HOLE).some(m => /^[\w.-]+$/.test(m[1]!.trim()) && !['part', 'status', 'board'].includes(m[1]!.trim())));
        clicked[byRow ? 'row' : 'part'].add(on.part);
        if (clicked.row.has(on.part) && clicked.part.has(on.part)) fail(at, `a click on "${on.part}" is on one of its items ({{key}} or {{field}} in what it does) or on the part (neither) — the triggers of one part do one of the two`);
        if (byRow && part!.interactive === false) fail(`${at}/on/part`, `the rows of "${on.part}" cannot be clicked — it says "interactive": false`);
      }
    }
  }

  // ── an element no part draws: kept and never shown ──
  const drawn = new Set<string>();
  const drawers = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(drawers);
    else if (isObj(node)) {
      if (node.as === 'element' && typeof node.element === 'string') drawn.add(node.element);
      Object.values(node).forEach(drawers);
    }
  };
  drawers(board.parts);
  drawers(board.presets);
  for (const name of Object.keys(elements)) {
    if (!drawn.has(name)) issues.push({ at: `/elements/${name}`, message: `no part draws "${name}" — add a part { "as": "element", "element": "${name}" }, or remove it`, hint: true });
  }

  // The paper of a palette is the fill of a part drawn in a frame. A board that sets it and draws no frame anywhere — no skin frame,
  // no part of its own, and nothing else that reads the paper (a band or tab title, an element or a symbol, a background picture) —
  // looks as if it had no paper: said, so a board that colours its cards is not left wondering why they stayed transparent.
  const framed = (part: unknown): boolean =>
    isObj(part) && ((typeof part.frame === 'string' && part.frame !== 'none') || (isObj(part.parts) && Object.values(part.parts).some(framed)));
  if (isObj(skin.palette) && skin.palette.paper !== undefined && skin.frame === undefined && skin.titles !== 'band' && skin.titles !== 'tab'
    && Object.keys(elements).length === 0 && !isObj(board.symbols) && !JSON.stringify(board.layout ?? {}).includes('"background"')
    && !Object.values(parts).some(framed) && !Object.values(presets).some(framed)) {
    issues.push({ at: '/board/skin/palette/paper', message: `"paper" fills a part drawn in a frame, and no part of this board is — they stay transparent on the board's background; give the skin a "frame" (${FRAMES.slice(0, 3).join(', ')}, …) or a part its own`, hint: true });
  }

  // ── keys the board has no place for — kept and never drawn — where nothing above has said so ──
  const said = new Set(issues.map(i => i.at));
  for (const { at, key, known } of unknownKeys(board)) {
    if (!said.has(at)) fail(at, `"${key}" has no place here — it would be kept but never drawn; this holds ${known.length > 0 ? known.join(', ') : 'nothing more'}`);
  }
  return issues;
}

/** What is wrong with the value of one field of a list option's item, by the type the widget library gives it — `undefined` when it is right. */
function settingProblem(value: unknown, { type, enum: words }: { type: string; enum?: readonly string[] }): string | undefined {
  const orObject = type.endsWith(' | object');
  if (words) {
    if (orObject && isObj(value)) return undefined;
    return words.includes(value as string) ? undefined : `should be one of ${words.map(w => `"${w}"`).join(', ')}${orObject ? ' or an object' : ''}, not ${JSON.stringify(value)}`;
  }
  if (type === 'number | string') return isNum(value) || typeof value === 'string' ? undefined : `should be a number or a text, not ${JSON.stringify(value)}`;
  if (type === 'string') return typeof value === 'string' ? undefined : `should be a text, not ${JSON.stringify(value)}`;
  if (type === 'number') return isNum(value) ? undefined : `should be a number, not ${JSON.stringify(value)}`;
  return undefined;
}

/** The smallest side, in a canvas's own units, of a placed box that can hold a part (a text, a value, a symbol). */
const MIN_BOX_SIDE = 8;

function isSize(v: unknown): boolean {
  return Array.isArray(v) && v.length === 2 && v.every(n => isNum(n) && n > 0);
}

/** A place by the items' fields: an object whose `at` is a list of names — a place by hand for an item called "at" is
 *  two numbers. */
function isByFields(v: unknown): v is Record<string, unknown> {
  return isObj(v) && Array.isArray(v.at) && v.at.every(n => typeof n === 'string');
}

/** A place that is a rule for the items (`flow`) — an item called "flow" has a place that is an array. */
function isByRule(v: unknown): v is Record<string, unknown> {
  return isObj(v) && isObj(v.flow);
}

function isPlace(v: unknown): boolean {
  return Array.isArray(v) && (v.length === 2 || v.length === 4) && v.every(isNum);
}
