// The rulebook an assistant reads to write a board. What the code knows — the kinds a
// part may be and their options, the tones, the emphases, the frames, the keys of a data read and of a link — is
// generated from the same lists the schema and the check read, so the rulebook never lists a kind the check refuses or
// leaves one out. Only what the code cannot say — why a board is written this way — is prose.

import { PART_KINDS, type PartKind } from './kinds.js';
import { boardSchema } from './schema.js';
import { EMPHASES, FRAMES, TONES, type Board } from './types.js';

type Schema = { properties?: Record<string, { description?: string }>; $defs?: Record<string, Schema> } & Record<string, unknown>;

/** A worked board: one read of a list, statuses, an element drawn per item in the board's own look, a chart, a link — valid as written. */
export const RULEBOOK_EXAMPLE: Board = {
  board: { accent: '#0b6e99', skin: { palette: { paper: '#ffffff', ink: '#10242e', muted: '#5b6f78', rule: '#c9d6db', backdrop: '#eaf1f3' } } },
  variables: { line: { options: ['L1', 'L2'], default: 'L1' } },
  statuses: { running: { tone: 'ok', label: '가동' }, down: { tone: 'alarm', label: '정지', emphasis: 'blink' } },
  elements: {
    pump: {
      template: '<article class="{{state}}"><h2>{{name}}<em>{{word}}</em></h2><p><b>{{flow | fixed:1}}</b> m³/h</p></article>',
      style: 'article{height:100%;box-sizing:border-box;padding:28px 32px;display:grid;align-content:space-between;background:#fff;color:#10242e;border-top:10px solid #0b6e99}h2{margin:0;display:flex;justify-content:space-between;font-size:28px}em{font-style:normal}p{margin:0;font-size:24px;color:#5b6f78}b{font-size:120px;line-height:1;color:#10242e}.down{background:#b3261e;border-color:#b3261e}.down *{color:#fff}',
      props: { name: 'string', state: 'string', word: 'string', flow: 'number' },
    },
  },
  data: {
    pumps: {
      from: 'plant', path: '/plant/pumps', list: '/value', key: 'id', time: 'updatedAt',
      fields: { state: { state: { run: 'running', trip: 'down', '*': 'off' } }, flow: { label: '유량', unit: 'm³/h', digits: 1 } },
    },
    hourly: { from: 'plant', path: '/plant/flow/hourly', list: '/value', where: { line: { variable: 'line' } } },
  },
  parts: {
    pumps: { as: 'element', element: 'pump', each: 'pumps', bind: { name: 'name', state: 'state.status', word: 'state', flow: 'flow' } },
    trend: { as: 'chart.line', of: 'hourly', title: '시간대별 유량', x: 'hour', y: 'flow' },
  },
  layout: {
    kind: 'canvas', size: [1600, 900],
    place: { pumps: { P1: [48, 144, 700, 280], P2: [852, 144, 700, 280] }, trend: [48, 472, 1504, 380] },
    shapes: { title: { text: '펌프장', at: [48, 80], size: 56 } },
    links: { pipe: { from: 'pumps/P1', to: 'pumps/P2', of: 'pumps[P1]', show: 'state', arrow: 'end' } },
  },
};

/** The rulebook, as Markdown. */
export function boardRulebook(): string {
  const schema = boardSchema() as Schema;
  const defs = schema.$defs ?? {};
  const keys = (def: string, skip: readonly string[] = []) => Object.entries(defs[def]?.properties ?? {})
    .filter(([key]) => !skip.includes(key))
    .map(([key, p]) => `- \`${key}\`${p.description ? ` — ${p.description}` : ''}`)
    .join('\n');
  const code = (words: readonly string[]) => words.map(w => `\`${w}\``).join(' · ');
  return [
    `# Writing a board

A board is one JSON object: where values come from (\`data\`), what is shown (\`parts\`) and where (\`layout\`).

${['board', 'symbols', 'presets', 'triggers'].filter(k => k in (schema.properties ?? {})).map(k => `- \`${k}\`${schema.properties![k]!.description ? ` — ${schema.properties![k]!.description}` : ''}`).join('\n')}`,

    `## data — read once, give meaning once

A read asks a connector (\`from\`) for a \`path\`. Parts name a read (\`"pumps"\`, the whole list) or one item of it (\`"pumps[P1]"\`, by its \`key\`). Data stays raw —
names, units, places and statuses live in \`fields\`. \`variables\` take values from outside: \`{ "variable": "line" }\` in a \`where\`, \`[$line]\` in an \`of\`, \`{{$line}}\` in a text. A value no list names is a \`kind\` (\`date\`, \`datetime\`, \`number\`, \`text\`) with a \`default\`, read in a \`where\` or a text only. A field's \`at\` points into one item, so what sits beside a \`list\` (a count, a total) needs a
read of its own with no \`list\` — \`{ from, path, fields: { total: { at: '/total' } } }\`. With a \`list\`, \`time\` is a field of each item; the answer's own is \`answerTime\`. Set \`fresh\` only when you know how often the source changes: an older value is marked late.

${keys('query')}

A field is \`{ at?, label?, unit?, digits?, format?, names?, state? }\`; it reads \`/<its name>\` of the item unless \`at\`
says where. \`format\` is a word — \`number:1\`, \`compact\`, \`percent\` (writes 73 as 73%), \`time\` …; a \`chart.bar\` · \`line\` · \`area\` takes its \`y\` fields' \`label\`, \`format\` and \`unit\`. \`state\` says how the value is doing, as a status: \`"raw"\` (the value is a status name), a map
(\`{ "trip": "down", "*": "off" }\`, \`*\` for the rest) or bands (\`["ok", 1, "warn", 5, "alarm"]\` — the status below the
first number, then from each number up); a time's \`state\` can follow the clock: \`{ "relative": ["past", -2700, "now", 1, "next", 2700, "later"] }\` — bands over the seconds from now to it (negative: gone by). \`names\` takes the same two forms for what a value is shown as (a word, a count of marks). A field can also be computed from the items of the list: \`derive: { op: count | sum | min | max | avg, field?, where? }\` — a part that reads the list (no item) shows it, a \`state\` on it can raise a status. A field that holds a list of objects says what its items' fields mean with \`items\`.`,

    `## statuses — how each status looks

Tones (always there): ${code(TONES)}. A board names its own statuses, each with a \`tone\`, a \`label\`, and optionally a
\`glyph\` and an \`emphasis\` (${code(EMPHASES)}; \`strike\` strikes the words through — cancelled, withdrawn). Anything showing a field with a \`state\` takes its status — colour,
label, glyph. Never write colours for statuses.`,

    `## parts — what, of what, which fields

\`{ "as": <kind>, "of": "<data>" | "<data>[<key>]", "show": "<field>" | ["<field>", …], "title"?, …options }\`. \`{{field}}\`
in a title or a label reads a field of \`of\` (a status card's \`subtitle\` · \`note\` and a header's \`kicker\` · \`subtitle\` too; a header's \`clock\` is \`true\` — now; its \`time\` · \`date\` name a field holding a date-time, \`since\` one written as how long ago); \`{{key}}\` is the item's key. \`presets\` hold shared settings a part takes
with \`use\`; \`each: "<data>"\` makes one part per item (ids \`<part>/<key>\`) — it takes no \`of\`, and is placed once. A \`group\` is several parts on a small
canvas of their own (\`size\` [w, h], or the reach of their boxes) — its parts and links read the group's \`of\` unless they name their own.

The board's own options take fields of what the part reads: a \`status-card\`'s \`meter\` is \`"<field>"\` or
\`{ "field", "min"?, "max"? (a number, or a field of the item), "form"?: "bar" | "segments" | "ring" }\`, its \`state\` (and a \`stat-list\`'s) the field whose status colours
it, a \`stat\`'s \`trend\` a field holding its recent values and \`change\` how much it moved (coloured by \`polarity\`), a \`list\`'s \`primary\` · \`secondary\` · \`trailing\` ·
\`badge\` · \`time\` fields of each row. A part that reads one item takes \`highlight: "<boolean field>"\` — a ring while it is true. \`dim\` fades it the same way. A part's look is said in words (\`scale\`: \`small\` … \`xxlarge\`): a \`label\`'s \`scale\` · \`ink\` (\`text\` · \`muted\` · \`accent\`) · \`face\` (\`pill\`), a header's \`scale\` · \`kickerInk\`, and \`numerals: { scale?, weight?, face? }\` (\`face\`: \`mono\`) for the figures of a \`stat\`, \`status-card\`, \`list\`, \`stat-list\`. Any other option is the widget's own — only those listed.

| kind | shows | reads data | options |
|---|---|---|---|
${PART_KINDS.map(kindRow).join('\n')}

Every \`chart.*\` also takes ${code(sharedChartOptions())}. A \`chart.gantt\`'s \`texture\` names a field whose words say how its interval is drawn: \`hatch\` (diagonal lines), \`dashed\` (a dashed outline), or both.`,

    `## layout — where, per view kind

- canvas — a screen seen whole, the usual: \`{ "kind": "canvas", "size": [w, h], "background"?, "place": { "<part>": [x, y, w?, h?] }, "shapes"?, "links"? }\` —
  \`background\` is an image (a plain colour is the skin's \`backdrop\`);
  an \`each\` part is placed item by item, by the read's \`key\` (\`{ "P1": [x, y, w, h], … }\`), or by its items' own fields: \`"quake": { "at": ["lon", "lat"], "frame": [-180, 90, 180, -90], "size": [14, 14] }\` puts each item
  at the point its two fields say; \`frame\` is the values at the canvas's left, top, right and bottom edges (left out: canvas coordinates), \`size\` the box centred on the point (a marker's dot alone is [14, 14]; with a name about [150, 40]). The data needs a \`key\`; the projection is linear — \`"matrix": [a, b, c, d, e, f]\` instead of \`frame\` turns or slants it: (x, y) lands at (a·x + c·y + e, b·x + d·y + f). Or by a rule: \`"<part>": { "flow": { "cell": [w, h], "columns": n, "gap"?: [across, down], "at"?: [x, y] }, "by"?: "<field>", "boxes"?: { "columns": n, "label"?: "{{key}}" } }\` — items flow in columns, or with \`by\` are grouped into labelled boxes (\`flow.pad\` [sides, top] kept clear inside). A shape is a \`box\` (with \`label\`), a \`text\` at a point,
  a \`line\` through points or a \`path\` (absolute M · L · C · Q · Z). A \`box\`, \`line\` or \`path\` with \`of\` and \`show\` takes its outline's colour from that field's status, and its form from the status's emphasis (\`hatch\` dashed, \`blink\` dots that travel, \`invert\` thicker), as a link does (a line or path takes \`flow\` too); a box or path with \`fill\` (\`tone\` or \`hatch\`) is filled with it too — or, with no \`of\`, in its own \`tone\` (\`width\`: 0 for no outline).
- grid — a page read and scrolled at a desk: \`{ "kind": "grid", "items": ["<part>", ["<part>", span], { "grid": [ … ], "span": n }, { "canvas": { … }, "span": n }] }\` —
  12 columns; an \`each\` part's items are cells (\`["pumps", 2]\`: six to a row); a grid in an item stacks what it holds.

A link joins two parts:

${keys('groupLink')}`,

    `## The look

A board is judged by eye, as a designer's finished work.
- Choose one visual idea from the subject (its signs, printed forms, materials) or the look the request names, and carry it through ground, type, edges and tiles: a ground, a surface, ink, a quieter ink, one accent. Status colours only for status.
- Draw what gives the board its face as elements: the masthead, the hero, the repeated tile, the counts, a gauge, a short list, the legend (in the marks the tiles use). Built-ins are for charts and long tables; give them the same look (\`skin\`, a chart's \`colors\`, a part's \`frame: "none"\`).
- One hero — what the viewer came for — in figures of 130–300 px on a 1600 × 900 canvas; other values 32–56, titles 22–28, text 16 or more.
- One grid: equal margins (about 48) and gaps (about 24), rows and columns ending on the same lines, the canvas filled. A block with little in it gets larger type or a smaller box, never a blank half. Separate by space and rules, not by white rounded cards.
- Size a box for its longest text; nothing cut, crowded or faint.
- Look at the picture as a strict art director: name the three weakest things, fix them, look again — twice.

An element is markup with its own CSS:
\`"elements": { "tank": { "template": "<svg …>{{level}}</svg>", "style"?: "…", "props": { "level": "number", "tone": "string" } } }\`
— its name is lowercase with hyphens; its root fills the box (\`height:100%;box-sizing:border-box\`). Every \`{{hole}}\` (in the template, never the style) is a declared prop (\`number\` · \`string\` · \`boolean\` · \`list\` · \`object\`), nothing computed in it: \`{{n | fixed:1}}\` · \`{{n | grouped:0}}\` (61,700) write a number, \`{{#p}}…{{/p}}\` shows when p has a value (\`{{^p}}\` when not) and repeats for each item of a \`list\` (the item's fields are its holes), \`style="width:calc(1% * {{pct}})"\` draws one. A part places it with
\`"as": "element", "element": "tank"\`, fixed \`props\` and \`bind\`: \`"<field>"\` the value as it is, ready for a CSS class (\`class="bed {{state}}"\`). Only a field with a \`state\` differs: \`"<field>"\` is then the status's label, \`"<field>.status"\` its name — the class — and \`"<field>.tone"\` its tone. One tile per item is \`each\`; a whole list in one element binds a field that holds it (\`{ "rows": "value" }\` of a read with no \`list\`). What markup cannot draw runs as a
\`"script"\` in place of the template — sandboxed, with no network, its props through \`ub.onProps\`, values out by \`ub.emit(name, value)\`, \`"resources"\` the
https:// origins it loads from.

What built-ins share is \`board.skin\`; a built-in part sets no fonts or colours of its own:
\`{ "palette"?: { "paper", "ink", "muted", "rule", "ground"? (text on the board), "backdrop"? (the board's own colour) }, "font"? · "display"? · "mono"? (font stacks), "frame"?, "radius"? (px), "shadow"?: "none" | "soft" | "hard", "titles"?: "plain" | "band" | "tab" }\`
— a frame is ${code(FRAMES)}; paper is what the widgets sit on, rule their lines; CSS reads them as
\`var(--u-widget-bg)\` · \`var(--u-widget-text)\` · \`var(--u-widget-text-secondary)\` · \`var(--u-widget-border)\`; a background picture follows the skin when it writes a colour as \`var(--u-widget-bg, #f6f4ef)\`. A built-in part may name its own \`frame\` (or \`none\`) and \`titles\`.
A web font is \`board.fonts\`: \`[{ "family", "src": "https://…" | "data:font/woff2;base64,…", "weight"?, "style"? }]\`.`,

    `## triggers — what the board does

A trigger is \`{ "on", "when"?, "do": [ … ] }\`. \`on\` a part clicked (\`{ "event": "click", "part" }\`), an event its element
raises (\`"element"\` with \`name\`), a part entering or leaving a status (\`"enter"\` · \`"leave"\` with \`status\`, and the
\`field\` whose state it is unless the part has its own) or the board opened
(\`"open"\`); \`when\` keeps it to a part in one of the statuses; \`do\` opens a link (\`open-link\`, \`url\` with \`{{part}}\` ·
\`{{status}}\` · \`{{board}}\` filled in), brings a part into view (\`focus\`), hands the host an event (\`emit\`), asks for
another board (\`go-to-board\`) or, on a click, sets a variable (\`set-variable\`, \`variable\` and \`value\`): what reads it redraws, the chosen part is marked. A part made per item is named per item (\`"pumps/P1"\`) — or, in \`on\`, by its own id for every
item at once: \`open-link\`'s \`url\` and \`set-variable\`'s \`value\` may then hold
\`{{key}}\` and \`{{field}}\` of the item: \`"/orders/{{key}}?line={{line}}"\`, holes in the path, query or fragment only.`,

    `## Rules

- Ids are the keys of each map, never an index.
- Every part is placed by the layout: a patch that adds a part places it too.

## Example

\`\`\`json
${exampleText(RULEBOOK_EXAMPLE)}
\`\`\``,
  ].join('\n\n');
}

/** A value on one line, `{"a": 1, "b": [1, 2]}`. */
function inline(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(inline).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')}}`;
  return JSON.stringify(v);
}

/** The example as text: each entry of the board's maps (`parts`, `data`, …) on a line of its own, what is inside an entry on that line — the same board in a third fewer characters than a one-item-per-line print. */
function exampleText(v: unknown, depth = 0): string {
  if (!v || typeof v !== 'object' || Array.isArray(v) || depth >= 2) return inline(v);
  const pad = ' '.repeat(depth + 1);
  const lines = Object.entries(v).map(([k, x]) => `${pad}${JSON.stringify(k)}: ${exampleText(x, depth + 1)}`);
  return `{\n${lines.join(',\n')}\n${' '.repeat(depth)}}`;
}

const optionsOf = (k: PartKind) => [...k.own, ...k.options];

/** The options every `chart.*` kind takes — the data columns and the like — said once under the table, not on each chart's row. */
export function sharedChartOptions(): string[] {
  const charts = PART_KINDS.filter(k => k.kind.startsWith('chart.'));
  return charts.length === 0 ? [] : optionsOf(charts[0]!).filter(option => charts.every(k => optionsOf(k).includes(option)));
}

/** A kind's row: its name, what it shows, whether it reads data, and its options — the board's own, then the widget's. */
function kindRow(k: PartKind): string {
  const reads = { needs: 'yes', may: 'may', no: 'no' }[k.of];
  const shared = k.kind.startsWith('chart.') ? sharedChartOptions() : [];
  const options = optionsOf(k).filter(option => !shared.includes(option));
  return `| \`${k.kind}\` | ${k.shows.replace(/\|/g, '/')} | ${reads} | ${options.length > 0 ? options.map(o => `\`${o}\``).join(' ') : '—'} |`;
}
