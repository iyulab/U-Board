# API Reference

This is the reference for the library's public surface (see the root [`README.md`](../README.md#use-it) for how
to install it). [`concepts.md`](concepts.md) explains what each term *means*; this document gives the concrete
shapes and a runnable example, so a consumer — human or automated — can write a board, implement an `Adapter` and
draw the board without guessing.

## Walkthrough

A minimal end-to-end example: one board with a single bound part, one `Adapter`
implementation, and the resolved picture a renderer would consume. It is an ES module (the package
ships ESM only) using top-level `await` — save it as `walkthrough.mts`, or in a project with
`"type": "module"`, and run it with `npx tsx walkthrough.mts` (or plain `node` on a version that strips
TypeScript types by default).

```ts
import type { Adapter, Board, ResolvedBinding } from '@iyulab/u-board/domain';
import { pictureOf, readerOf } from '@iyulab/u-board/domain';
import { resolveDocument } from '@iyulab/u-board/picture';

// 1. An Adapter resolves this system's own reference shape to a value + connection quality.
//    Nothing about `ref`'s shape is fixed by the core — each adapter defines and interprets it.
export class ExampleAdapter implements Adapter {
  readonly id = 'demo'; // matches the `from` a data read names to select this Adapter

  async resolve(ref: unknown): Promise<ResolvedBinding> {
    const key = ref as string;
    if (key === 'pump-a.state') {
      return { value: 'running', quality: 'live' };
    }
    return { value: undefined, quality: 'disconnected' };
  }
}

// 2. A board: one data read through that adapter, one part that shows it, and where the part is.
export const board: Board = {
  data: { pumpA: { from: 'demo', ref: 'pump-a.state' } },
  parts: { 'pump-a': { as: 'stat', of: 'pumpA', title: 'Pump A' } },
  layout: { kind: 'canvas', size: [400, 200], place: { 'pump-a': [0, 0, 160, 80] } },
};

// 3. pictureOf draws the board as the renderer reads it — every part a widget bound to its read —
//    and resolveDocument runs those bindings against the given adapters: every widget's bound props
//    carry resolved values, and a `quality` map records how current each bound prop is.
const picture = await pictureOf(board, readerOf([new ExampleAdapter()]));
export const resolved = await resolveDocument(picture, [new ExampleAdapter()]);

const [pumpA] = resolved.kind === 'canvas' ? resolved.nodes : [];
console.log(pumpA?.widget.quality); // { 'data.value': 'live' }
```

This exact file also lives at [`packages/core/src/examples/walkthrough.ts`](../packages/core/src/examples/walkthrough.ts),
where a test (`walkthrough.test.ts`) re-runs it and asserts on the value printed above — so if a future change to
drawing or resolving a board, or to this package's exports, makes it wrong, that test fails instead of this page
silently drifting. A second test in the same file checks this code block is byte-identical to that source file, so
the two can't quietly diverge from each other either.

## Entry points

| Import | Contents | React / canvas |
|---|---|---|
| `@iyulab/u-board/domain` | The board language — its types, `boardSchema`, `validateBoard`, the part kinds — drawing a board's picture (`pictureOf`, `readerOf`, `toViewDocument`), the `Adapter` contract, JSON Patch, connection-quality text | No — and no package at runtime |
| `@iyulab/u-board/classes` | `classAdvice(board)` — a promise of advice on the class words of its templates: words nothing answers for, and the same words written in several places |
| `@iyulab/u-board/picture` | The picture a board is drawn as: `ViewDocument` and its parts, `resolveDocument`, `boardStateOf`, the trigger decisions, the HTTP connector's reference, element frames, `lintViewDocument` — what a server or an assistant reads off a drawn board | No — and no package at runtime |
| `@iyulab/u-board/check` | `checkBoard`, `emptyBoard`, `sourceAdvice`, `boardRulebook` — the board check an author or an assistant reads, and the rulebook it writes by | No — and no package reached at run time |
| `@iyulab/u-board/viewer` | `BoardView`, `ViewerPage` (a picture drawn as given), the labels, `serverClock`, `setMediaOrigins` | Yes |
| `@iyulab/u-board/element` | `<u-board-view>`: `BoardView` as a custom element, for a page without React (below) | No — inside |
| `@iyulab/u-board` | Everything in `domain` and `viewer` | Yes |
| `@iyulab/u-board-designer` | `BoardAuthoring`, the authoring tool (a package that builds on this one) | Yes |

A board is what is written, stored and sent; the picture is what the renderer makes of it, and nobody writes one.

### `<u-board-view>`

Importing `@iyulab/u-board/element` defines it. It takes what `BoardView` takes, as properties — `board`, `base`, `adapters`, `variables`, `pollIntervalMs`, `labels`,
`clock`, `pointAt`, `linkOrigins`, `elementOrigins`, `elementFrames`, `boardId`, `attribution`, `contextMenu`, `zoomButtons`, `cullParts`, `summarizeParts` — and `board-id`,
`poll-interval-ms` and `aria-label` (the view's name) as attributes too. As with `BoardView`, pass the same object until it changes.

| Event | `detail` | `BoardView`'s |
|---|---|---|
| `u-board-trigger` | `BoardEvent` | `onTrigger` |
| `u-board-navigate` | `BoardTarget` | `onNavigate` |
| `u-board-variable` | `VariableChoice` | `onVariable` |
| `u-board-input` | `BoardInput` | `onInput` |
| `u-board-state` | `BoardState` | `onBoardState` |

The events do not bubble: listen on the element. It fills its parent, as `BoardView` does, unless a rule of the page gives it a size, and it draws in the page's own tree, not in a
shadow root, so `styles.css` has to be where the element stands — in the shadow root, when it stands in one. Moved within the page it keeps its drawing; taken out, it lets go of it.
The widget library stays an import of the file, so a page that uses it too has one copy; the licenses of what is inside are in `THIRD-PARTY-NOTICES.md` beside it.

## The board

```ts
interface Board {
  board?: { title?: string; theme?: 'light' | 'dark'; accent?: string; skin?: Skin; fonts?: BoardFont[] };
  statuses?: Record<string, Status>;
  symbols?: Record<string, { viewBox?: string; path?: string }>;
  elements?: Record<string, ElementDefinition>;
  data?: Record<string, Query>;
  presets?: Record<string, Part>;
  parts: Record<string, Part>;
  layout: CanvasLayout | GridLayout;
  triggers?: Trigger[];
}
```

A board is one JSON object. It says once where its values come from and what they mean (`data`), what it shows
(`parts`) and where (`layout`), and declares its statuses and its look once for the whole board. Everything a person
picks is addressed by id — the key of its own map — and there is one way to write each thing. Coordinates appear only
in a canvas layout. A worked board, valid as written, is exported as `RULEBOOK_EXAMPLE`:

```json
{
  "statuses": { "running": { "tone": "ok", "label": "Running" }, "down": { "tone": "alarm", "label": "Down", "emphasis": "blink" } },
  "data": {
    "pumps": {
      "from": "plant", "path": "/plant/pumps", "list": "/value", "key": "id", "time": "updatedAt", "fresh": 60,
      "fields": { "state": { "state": { "run": "running", "trip": "down", "*": "off" } }, "flow": { "label": "Flow", "unit": "m³/h", "digits": 1 } }
    },
    "hourly": { "from": "plant", "path": "/plant/flow/hourly", "list": "/value" }
  },
  "parts": {
    "P1": { "as": "status-card", "of": "pumps[P1]", "title": "Pump 1", "show": ["state", "flow"] },
    "P2": { "as": "status-card", "of": "pumps[P2]", "title": "Pump 2", "show": ["state", "flow"] },
    "flow": { "as": "chart.line", "of": "hourly", "title": "Flow by hour", "x": "hour", "y": "flow" }
  },
  "layout": {
    "kind": "canvas", "size": [720, 360],
    "place": { "P1": [40, 40, 200, 120], "P2": [440, 40, 200, 120], "flow": [40, 200, 640, 140] },
    "shapes": { "title": { "text": "Pump station", "at": [40, 24] } },
    "links": { "line": { "from": "P1", "to": "P2", "of": "pumps[P1]", "show": "state", "label": "{{flow}}", "arrow": "end" } }
  }
}
```

`emptyBoard(kind)` is a board of a canvas (1280 × 720) or a grid with nothing on it yet.

### `board` — the look

`title`, `theme` (`light`, the default, or `dark` — set to match the background, not the viewer's theme), `accent` —
the board's own primary colour, which a header's banner and the `accent` tone draw with — `skin`, and `fonts` (below):

```ts
interface Skin {
  font?: string;
  display?: string;
  mono?: string;
  palette?: { paper?: string; ink?: string; muted?: string; rule?: string; ground?: string; backdrop?: string;
              ok?: string; info?: string; watch?: string; warn?: string; alarm?: string; off?: string; idle?: string;
              past?: string; now?: string; next?: string };
  frame?: 'card' | 'flat' | 'glow' | 'plate' | 'ticket' | 'postage' | 'tape';   // FRAMES
  radius?: number;
  shadow?: 'none' | 'soft' | 'hard';
  density?: 'regular' | 'compact';
  looks?: Record<string, string>;   // names for class words the elements use more than once
  numerals?: { scale?: 'small' | 'regular' | 'large' | 'xlarge' | 'xxlarge'; weight?: number; face?: 'plain' | 'mono' };   // NUMERAL_SCALES · NUMERAL_FACES
}
```

`paper` · `ink` · `muted` · `rule` draw a framed part; `backdrop` is the board's own background colour, behind every part (a
background picture is drawn over it); `ground` is text on the board's background. A tone's name gives that tone its colour on this board —
`{ "alarm": "#d8232a" }` — wherever it is drawn: a widget, a link, a ring, an element (`accent` is the board's own `accent`). Every built-in
reads the skin; no part sets fonts or colours of its own. `density: "compact"` draws every part whose widget has a `compact`
option compact, unless the part sets `compact` itself. `numerals` sets the headline figure of a `metric` or `stat-group`: `scale` is
`small` (0.75×) · `regular` (as drawn) · `large` (1.25×) · `xlarge` (1.75×) · `xxlarge` (2.5×) of its size at the width it is drawn in, `weight` a font
weight from 100 to 900. `face: "mono"` draws every figure of the board — a table column, a bar's value, a gauge's reading — in the skin's `mono` font, digits of one width; `"plain"` is the body's font, and what a part's own `numerals.face` says wins over the skin's. `ground` is the colour of a text shape that has no tone of its own — the words written on the board's background.
A palette value is a colour — a hex colour, `rgb()`, `hsl()`, a CSS colour name or `transparent`; a font is family names
separated by commas (`"Noto Sans KR", sans-serif`); a radius is a number of pixels, 0 or more. `validateBoard` names what
is none of these, and the viewer leaves such a value out — a skin never carries a `url()` or a rule into the page's CSS. A skin and
its palette are objects with the keys above; `validateBoard` also names a skin written as anything else (a frame's name goes in `frame`) and a key they do not have.

A background picture is drawn as an image, which reads no CSS variables, so it follows the skin by naming the widgets' own tokens with
the colour it has by itself as the fallback: `fill="var(--u-widget-bg, #f6f4ef)"` (`--u-widget-bg` is `paper`, `--u-widget-text` `ink`,
`--u-widget-text-secondary` `muted`, `--u-widget-border` `rule`, `--u-widget-font-family` `font`). Drawn on its own the picture shows the
fallback; when the board's skin names that token, the viewer writes the skin's value in place of the whole `var(…)` before drawing. Only a
picture the board carries (`data:image/svg+xml`) can be read — one at an address is drawn as it is — and a picture that names no token is
untouched. The same holds for the pictures a template element's `style` carries as `url("data:image/svg+xml,…")` (a pictogram repeated as a
background, a pattern): written with the tokens and a fallback, they take the skin's values.

#### `fonts` — web fonts a board loads

```ts
interface BoardFont {
  family: string;            // one name — "Noto Sans KR" — which a skin's font stacks and an element's CSS call it by
  src: string;               // an https:// address, or an inline data:font/woff2;base64,… URL (woff2 · woff · ttf · otf)
  weight?: number;           // 100–900, default 400
  style?: 'normal' | 'italic';
}
```

`board.fonts` lists up to eight fonts. The viewer registers each with the page's font set (`FontFace`) once, before the board's text is drawn,
so `skin.font`, `skin.display`, `skin.mono` and a template element's CSS name the family like an installed one; until a face has loaded, text is drawn
in the next family of its stack, and a face that cannot be fetched leaves it there. A font the host page already provides needs no entry.
`validateBoard` refuses a family that is not one name, a source that is neither form, a weight or style out of range, and an inline font over
300,000 characters — a large font, a CJK one especially, belongs at an address. The board only names where a font comes from: the host decides
which origins may serve one (a page's content security policy `font-src`, as `setMediaOrigins` does for images), and `u-board-render` fetches
the address from the machine it runs on. The licence of a font is its author's to check — a board that names a font carries no licence with it.
A script element runs in a frame with no network and does not see the board's fonts.

### `statuses`

```ts
interface Status { tone: Tone; label?: string; glyph?: string; emphasis?: Emphasis }
```

A board names its own statuses — the words a field's `state` gives (`running`, `down`) — each drawn in one of eleven
tones (`TONES`: `ok` `info` `watch` `warn` `alarm` `off` `idle` `accent`, and the places in a sequence `past` `now`
`next`), with its words, optionally a mark and an emphasis (`EMPHASES`) that adds a second channel besides colour.
A part that shows a field with a state takes the status's colour, words and mark; a board never writes colours for
statuses. A chart takes the colour: each bar of a `chart.bar` and a `chart.waterfall`, each point of a `chart.line`, `chart.area` and
`chart.scatter` is in the colour of its `y` value's status, while a line and a fill keep the colour of the series (a line of more than
sixteen points marks only the ones in `watch`, `warn` or `alarm`). That holds for a chart of one series that gives no colours of its own
(`colors`, `series[].color`): with several, a colour says which series, and the check says that the state is not shown. Other charts
show no states. A status's emphasis reaches the status card, the stat, the status grid's cells, a link's line, a shape's fill and
a marker — which draws it on its point (`invert` a dot hollow and a ring filled, `hatch` hatched, `blink` blinking, or ringed
for a reader who asks for less motion), `stamp` on its status words and `strike` through them (cancelled, withdrawn; a link's line and a shape's fill have no words to strike). A part `as: "legend"` shows the statuses the board uses.

### `data` — where values come from, and what they mean

```ts
interface Query {
  from: string;                 // the connector, or the adapter
  path?: string;                // the request an HTTP connector is asked
  ref?: unknown;                // what any other adapter reads, as it defines it
  list?: string;                // a JSON Pointer to the list of items in the answer
  key?: string;                 // the field that names each item
  members?: true | { value: string }; // the list is an object keyed by names: one item per member
  where?: Record<string, string | number | boolean>;
  time?: string;                // the field holding when the source observed an item
  answerTime?: string;          // where the answer says when it was observed as a whole
  pivot?: { key: string; value: string };
  fresh?: number;               // seconds a value may be old and still be current
  now?: { delay?: number; step?: number };
  zone?: string;                // the IANA time zone the source writes times in
  fields?: Record<string, Field>;
}

interface Field {
  at?: string;                  // where the value lives in the item, when not /<field name>
  label?: string;
  unit?: string;
  digits?: number;
  format?: string;              // the widget library's value format: 'number:1', 'percent' (73 is written 73%), 'time', 'date:short', 'date:weekday' …
  names?: ValueMapping;         // the words a raw value is shown as
  state?: 'raw' | ValueMapping; // how the value is doing, as a status
  items?: Record<string, Field>; // a field that holds a list of objects: what each field of its items means
  derive?: { op: 'count' | 'sum' | 'min' | 'max' | 'avg'; field?: string; where?: Record<string, string | number | boolean> }; // computed from the list
}

type ValueMapping = Record<string, string> | (string | number)[];
```

A data read is read once, for every part that shows it. Data stays as the source sends it: names, units, digits and
statuses live in `fields`, never in the data. Parts name a read whole (`"pumps"`) or one item of it
(`"pumps[P1]"`, by its `key`; without a `key`, by its place in the list) — or a list that item holds
(`"pumps[P1].readings"`).

- **An HTTP connector** is asked a `path`, relative to the connector's address — a path starting with one `/`, with
  its query. `list` points at the items in the answer; `where` keeps the items whose fields equal those values
  (`"12"` and `12` match) — the rows a list or a table is about. A field can be said not to be a value
  (`{ "room": { "not": "704" } }`) or to be one of some (`{ "room": { "in": ["701", "702"] } }`); an item without the field
  equals nothing, so `not` keeps it and `in` leaves it out. Nothing else is a condition. `pivot` reads a list of one row per name
  (`{ "category": "T1H", "obsrValue": 3.1 }`) as one item: each row's `key` field names a field, its `value` field is
  that field's value. `members` reads an object keyed by names as a list: `"list": "/by_line", "key": "line", "members": true` makes
  of `{ "by_line": { "press": { "kw": 40 }, … } }` the items `{ "line": "press", "kw": 40 }`, …. When the members are values and not
  objects (`{ "p50": 0, "p90": 70 }`), `{ "value": "<field>" }` names the field each goes in. The items stand in the order JSON
  gives the names, those that are whole numbers first; without `members` an object where a list goes is no list.
- **Any other adapter** — one the host provides — is given its own `ref` and answers one item (an object of fields, or
  a value a field reads with `at: ""`); a `ref` read takes only `fields`.
- **Time.** `time` names the field (or a field declared with `at`) holding when the source observed an item, and
  `answerTime` a JSON Pointer to the time of the answer as a whole — the time of a part reading the whole list. A time
  is read as epoch seconds or milliseconds (a number, or a string of 10 or 13 digits), ISO 8601 and the variations
  sources write (`2026-10-09 19:10`, `2026.10.09`, a missing offset, or an offset in hours alone such as `+09`), or
  compact digits (`202610091900`, `20261009 1910`, `20261009`); a time without an offset is on `zone`'s clock (UTC when
  absent). A field holding something else makes the read `disconnected` with reason `format`, and so does a time more
  than five minutes after the read — a source cannot have observed it yet; the usual cause is a missing `zone`. A value
  whose answer names no time is observed when the response says it was made: its `Date` header, or — when a cache or
  proxy served an older answer — the `Age` it reports (the larger of the two counts, RFC 9111 §4.2.3); a response with
  neither, or a `Date` more than five minutes ahead of the server's clock, is taken as made when it was received.
- **`fresh`** — how old the source's value may normally be and still be current, as HTTP's `max-age` says of a
  response. Older than this by its observed time, a value reads `stale` with reason `lagging`: the source's latest, but
  behind. It also spaces the source's requests — a read answers later reads of the same request for an eighth of it —
  which spends a daily request quota that much more slowly.
- **`unchanged`** — on a field whose value keeps moving while its source works: how long it may stay the same. `"level":
  { "unchanged": { "since": "changedAt", "limit": 600 } }` marks a level the source still calls current but that last changed more than ten
  minutes ago — a sensor that is stuck — `stale` with reason `unchanged`. `since` names the field of the item holding when the value last
  changed, as the source says it (a time as `time`'s; one left empty says nothing, and the value is not judged). A source that does not say
  is read without `since` — `"unchanged": { "limit": 600 }` —, and the value is judged by what its adapter has seen (`ResolvedBinding.unchangedSince`):
  the U-Board server remembers since when it has read the same value, an adapter that remembers nothing leaves it unjudged. It is not the item's
  `time`, which moves on with every observation. A read by `ref` always leaves `since` out. It is about one value
  read from one item — a table or a list marks no value on its own, and the check says so.
- **A source asked for a given time.** `path` may hold time places, `{{now:yyyyMMdd}}` and `{{now:HHmm}}` — a pattern
  of `yyyy` `MM` `dd` `HH` `mm` with `-` `.` `:` `_` `T` between — that each request fills in on `zone`'s clock, at the
  time `now` names: the time the request is sent, `delay` seconds earlier — how long after a time the source has its
  data — rounded down to a multiple of `step` seconds — how often it has new data — counted from midnight. A source
  that publishes each hour's observations forty minutes after the hour is `{ "delay": 2400, "step": 3600 }`: at 13:31
  it is asked for 12:00, at 13:41 for 13:00. Any other `{{…}}` in a path is refused.
- **Mapping.** `state` and `names` take the same two forms: a map of raw values to names, `"*"` for anything else
  (`{ "trip": "down", "*": "off" }`), or bands of numbers — the name below the first number, then from each number up
  (`["ok", 70, "warn", 80, "alarm"]`). `state: "raw"` says the value already is a status name. A reading the mapping
  names nothing for is in no status. A field that holds a list of codes (`["erp", "wms"]`) is named code by code and read as
  one text, `ERP · WMS`. A `state` on a field that holds a time can follow the clock:
  `{ "relative": ["past", -2700, "now", 1, "next", 2700, "later"] }` reads the bands over the seconds from the time the board is
  read to the value (ISO text, or epoch seconds or milliseconds), negative once it has passed — here a session that began more
  than 45 minutes ago is `past`, one that began within the last 45 is `now`, one that begins within 45 minutes is `next`, a later
  one is `later`. The time is taken once for a whole document when it is resolved — by the clock the viewer is given (see
  `clock` under «Describing connection quality»), else the machine's; a value that is no time is in no status.
- **Fields of the items a field holds.** A field whose value is a list of objects (`{ "value": [{ "state": "run" }, …] }`) says what
  each field of those items means with `items` — the same `at` (relative to the item, `/state`), `names` and `state` a field of a
  read has. An element's `list` prop bound to that field (`"bind": { "items": "value" }`) reads every item with the words
  its `names` give under the field's own name (`{{state}}`) and its tone, status words, emphasis and mark beside it
  (`{{state$tone}}`, `{{state$status}}`, `{{state$emphasis}}`, `{{state$glyph}}`). Items do not nest; a value format is written
  in the template (`{{count | number:1}}`). A field with `items` may also say `key`: the field of those items that names each
  one. The parts a group makes per item of that list (`each: "/assets"`) are then named by it (`machine/M2`) and read the
  item by that field — a list the source sends in another order is still the same items. Without a `key`, an item is named
  by its place in the list. A `key` needs the group's own data to have a `key` too.
- **Fields computed from the list.** A read with a `list` can declare a field the source does not send — `"down": { "derive":
  { "op": "count", "where": { "state": "trip" } } }`, `"mean": { "derive": { "op": "avg", "field": "flow" }, "digits": 1 }` —
  the number of items, or the sum, smallest, largest or mean (`sum` · `min` · `max` · `avg`) of one field of them, over the
  items `where` keeps (equal to a value, or `{ "not" }` / `{ "in" }` as in a data's `where`). A part that reads the list (`"of": "<data>"`, no item) shows it like any field and it has `names`,
  `digits`, `format` and a `state`, so "the number of products out of stock" can raise a status. The list is read once, whole;
  a derived field is as current as the list (`lagging` and `disconnected` follow it). An item's field that is not a number
  is left out; the count and the sum of nothing are 0, the smallest, largest and mean of nothing are no value (`disconnected`
  with reason `address`). It reads the list, so a part of one item (`"of": "<data>[<key>]"`) cannot show it. A source that
  serves its list in pages gives only the page that was read: the count is of those items, not of the whole.
- **A list inside an item, one part per item.** In a group made per item of a data, a part with `"each": "/assets"` (a pointer
  into the group's item, relative like the `at` of an item field) is drawn once per item of that list — ids `zones/Z1/machine/0`,
  an item named by its place in the list — and reads it from the answer the group's item came with. It is placed in the group's
  `place` by item (`{ "0": [x, y, w, h] }`) or by the fields of its items (`{ "at": ["x", "y"], … }`); its fields are the list
  field's `items`.
- **A list inside an item, read whole.** `"of": "pumps[P1].readings"` gives a part the list the field `readings` of that one item
  holds, as rows: a chart of the forecast, a table of the steps. The field says what its items' fields mean (`"readings": { "items":
  { "day": {}, "flow": { "unit": "m³/h" } } }`), and the part names those. With a variable for the item (`"pumps[$pump].readings"`)
  one board is the detail of whichever item is chosen. The list is as current as the item it is in.

### `parts` — what is shown, of which data

```ts
interface Part {
  as?: string;                  // the kind
  use?: string;                 // a preset whose settings this part takes; its own win
  of?: string;                  // '<data>' for the whole, '<data>[<key>]' for one item, '<data>[<key>].<field>' for a list in it
  each?: string;                // a data list: one part per item, ids '<part>/<key>'
  title?: string;
  subtitle?: string;            // a line under the title, on a part a widget draws
  show?: string | string[];     // the fields it shows
  [option: string]: unknown;    // the kind's options
}
```

A part never says where it is — the layout does. `{{field}}` in a title, a subtitle or a label reads a field of what the part
reads, `{{key}}` its item's key. `presets` hold settings parts share (`use`). `each: "<data>"` makes one part per item
of a list, with the ids `<part>/<key>`; it takes no `of`, and the layout places it once — a grid lays out its items in
order, a canvas places them item by item inside its entry. `highlight: "<field>"` marks one item out from the others like it,
apart from its status: while that field of the item the part reads is true (`true`, the text `true`, or a number other than 0),
a ring in the board's accent is drawn around the part. `dim: "<field>"` is its opposite, read the same way: while the field is true the part is drawn faded, so a set of items the field picks out stands out among the rest. (A marker that is drawn as a point because too many are in view is not faded.) Both need a part that reads one item — `"of": "<data>[<key>]"`, or `each`.

`"empty": false` leaves a part out while the list it reads has no items — a table of alarms that is there only when there are any. In
a grid the items after it move up, so give it a row of its own; on a canvas its place stays bare, and a link to it is not drawn. It is
about a list the source answered with: one that could not be read, or is only the last one known, is not empty, and the part stays with
its mark. (A read whose answer holds `null` where the list should be has no items either.) An `each` part needs no such word — it is made
per item.

A chart, a `table`, a `list`, a `bar-list` or a `status-grid` can say so instead: `"empty": "No alarms"` shows those words in its place
while the list has no items, and `true` the usual ones in the viewer's language. A list that could not be read is not said to be empty;
one last known to be empty is, with the part's mark. The words read no field — a `{{$variable}}` they do.

`subtitle` is a second line, smaller and quieter, under the title of any part a widget draws: what the figures are of, their span, their
source. A `stat` writes it under its figure, and a `gauge` that has one draws its title over the dial instead of in it. The board's own
kinds (`marker`, `label`, `legend`, `group`, `element`) take none.

The kinds come from three places, listed with their options as `PART_KINDS` (`partKind(as)` finds one):

- **General built-ins**, each drawn by a widget of [`@iyulab/u-widgets`](https://github.com/iyulab/u-widgets):
  `status-card`, `header`, `stat`, `stat-list`, `list`, `table`, `bar-list`, `status-grid`, `gauge`. The board reads
  some options itself, as fields of what the part reads — a `status-card`'s `meter` (`"<field>"`, or
  `{ field, min?, max?, form?: 'bar' | 'segments' | 'ring' }`, where `min` and `max` are numbers or the name of a field of the item, as a gauge's
  `max` is) and `state`, a `stat`'s `trend` (a field of the item holding its recent values, a list of numbers, drawn as a line under the value) and `change` (a field holding how much the value moved, written with that field's `unit`, its arrow from its sign; `polarity` — `higher-better` · `lower-better` · `neutral` — says whether a rise is good, and colours it), a `list`'s `primary` · `secondary` ·
  `trailing` · `badge` · `time` — and hands any other option to the widget, which takes only those it lists. A part also sets how it is
  drawn with words, never pixels or colour codes: a `header`'s `scale` (`small` · `regular` · `large` · `xlarge` · `xxlarge` — its heading) and
  `kickerInk` (`muted` · `accent`, the line above it); a `header` also shows the time and the date its data gives — `time` and `date` each name a field
  of what it reads (an ISO time such as `2026-11-02T14:10:00Z`), apart from `clock`, which is the time of day now, and `since` shows that time as how long
  ago it was; a data read's `zone` is the clock a time with an offset is shown on; the figures of a `stat`, a `status-card` and a `list` through `numerals`
  (`{ scale?, weight? }`, as a skin's — a `stat`'s is its headline figure over the skin's, a `status-card`'s the values of its readings, a
  `list`'s the value at the end of a row and its time; the skin's `numerals` reaches only a `stat`). Without them a part is drawn as before.
- **Charts** — every chart of the widget library (`chart.line`, `chart.bar` …), with their mapping options (`x`, `y`,
  `label`, `value`, `group` …) naming fields of the rows they read. A `chart.bar`, `chart.line` or `chart.area` takes what
  its `y` fields declare, unless the part says otherwise: each series its field's `label` (over it, `series[].label`), the
  value axis, value labels and tooltip the fields' `format` or `digits` (over it, `yFormat` — `xFormat` when `horizontal`)
  and `unit`. A line of its `referenceLines` has its value written in it, or reads it: `{ "of": "limits[A]", "value": { "field": "max" },
  "label": "Upper {{max}}" }` is one line, `"of": "limits"` one per item of the list, and a field computed over a list (`derive`) one of the
  whole list; `axis`, `color` and `style` are written as on any line. Until its value is read the line is not drawn, and the chart carries
  the mark of a read that failed. On an axis of times (`axis: "x"`) its value is a time as the rows write one. Rows that hold one value
  for each category *and* group — `{ month, region, sales }`, as a grouped query answers — are drawn with `color`, the field of the groups:
  `"x": "month", "y": "sales", "color": "region"` is one series per region, stacked with `stack`. `colors` is a list, one colour per series or slice in turn, or an object that pairs each with its own —
  `{ "run": "#0b6e99", "stop": "#c2410c" }`, by the value the source gives (or the word drawn for it), or by a series's field — so a colour
  stays with its value whatever the order. `showLabel: "total"` writes a stacked `chart.bar`'s sum at the end of each bar. A chart always
  carries a table of its values for a screen reader; `viewAsTable: true` adds a button that shows it in place of the drawing. The axis is written one way, so `y` fields that do not agree on one leave it plain, and the check advises it.
- **The board's own**: `marker` — a point on a canvas in its status, with a label (`shape`, or `symbol` naming one of
  the board's symbols; `labelAt`: `right` · `left` · `above` · `below` — or `auto`, where there is room (below) — puts the point at the middle of the part's box and
  its words on that side of it, so a link to the part meets the point — without it the point is at the box's left, the
  words beside it); `label` — a text, fixed or from a field (`scale` as a heading's; `ink`: `text` · `muted` · `accent`; `face`: `plain` · `pill` — a faint
  rounded surface under the text; a status colours the text over `ink`); `legend` — the statuses in use; `group` — several
  parts drawn together on a small canvas of their own (`size`, `parts`, `place`, `shapes`, `links`), its parts reading
  the group's `of` unless they name their own and addressed `<group>/<part>`; `element` — a drawing of the board's
  `elements` (`element`, fixed `props`, and `bind` from a prop to a field — `"<field>"`, its status `"<field>.status"`
  or tone `"<field>.tone"`).
  With `labelAt: "auto"` the words of each marker go below, right, above or left of it, whichever none of its links leaves and is clear of
  the other points and words and of the parts beside it (a part that markers stand on is read over). Where there is not room for all, a marker in `alarm`, then `warn`, then
  one in `watch` or whose value is not current, says everything first; the rest say their names, and more where room is left. A point with no room for a
  name says it when pointed at, and a line under the board counts them (`ub-labels-left`).

### `layout` — where

```ts
interface CanvasLayout {
  kind: 'canvas';
  size: [number, number];
  background?: string;                                     // an image's address, drawn at the canvas's size
  place: Record<string, Place | Record<string, Place> | DataPlace>; // an `each` part: by item key, or by its items' fields
  shapes?: Record<string, Shape>;
  links?: Record<string, Link>;
}
type Place = [number, number] | [number, number, number, number];   // [x, y] or [x, y, width, height]

interface GridLayout { kind: 'grid'; items: GridItem[] }
type GridItem =
  | string                                                  // a part
  | [string, number]                                        // [part, span]
  | { id?: string; span?: number; height?: number; grow?: boolean; canvas?: Omit<CanvasLayout, 'kind'>; grid?: GridItem[];
      scroll?: 'y' | 'x'; fixed?: number };                 // with a canvas and a height
```

- **Canvas** — parts placed by coordinates over a drawing. A part placed without a size takes its kind's. `shapes` are
  purely visual: a `box` (`[x, y, w, h]`, with a `label`), a `text` `at` a point (`size`), a `line` through points or a
  `path` (absolute `M` · `L` · `C` · `Q` · `Z`), each with an optional `tone`, `width` and `dash` — and, for a line or a path, `flow`, as a link's: a pipe or a belt something travels along, in the order of its points. A `box`, a `line` or a `path` can show a
  state as a link does: `of` the data item it reads (a shape in a group reads the group's data), `show` a field with a `state` — its
  outline takes the state's tone — and, for a box or a path, `fill`: `tone` fills it in that tone, `hatch` draws diagonal lines in it
  (which read without colour); a status whose `emphasis` is `hatch` hatches a `tone` fill too. The outline of a line or a path takes the
  emphasis as a link's does (`hatch` dashed, `blink` travelling dots, `invert` thick). A text is drawn as it is. The items of an
  `each` part are placed one by one under its entry, or — for data whose items change and cannot be named — by their own
  fields: `{ "at": ["lon", "lat"], "frame": [-180, 90, 180, -90], "size": [14, 14] }` puts each item at the point the
  two fields say. `at` names the fields holding x and y (each where its field says it lives, `at` of the field); `frame`
  is the values at the canvas's left, top, right and bottom edges, mapped linearly (the canvas's own coordinates when
  left out); the position is the centre of the item's box, `size` when given — or the middle of one of its edges with
  `"anchor": "left" | "right" | "top" | "bottom"` (`"center"` is the default): a marker whose dot sits at the left of its
  label is `left`, a pin that rises from its point is `bottom`. An item with no number in either field, or
  outside the frame, is not drawn — `look` and `pictureOf`'s `unplaced` count them. The data needs a `key`, and a part is
  placed one way, not both. The projection is linear: right for a plan and an equirectangular map, off for a Mercator one
  over a wide range. A plan turned on the page, or a floor drawn in isometric, takes `"matrix": [a, b, c, d, e, f]` in place
  of `frame`: an item at (x, y) is at (a·x + c·y + e, b·x + d·y + f) on the canvas (an SVG or CSS `matrix`), and one that
  lands off the canvas is not drawn. Items can also be placed by a rule: `{ "flow": { "at": [16, 140], "cell": [114, 98], "gap": [6, 52], "columns": 7 } }`
  lays them out in the order the data gives them, `columns` to a row, each in a `cell`, `gap` apart. With `"by": "<field>"` and
  `"boxes": { "columns": 4, "at": [16, 104], "gap": [10, 10], "label": "{{key}}" }` they are grouped by the field's value instead: each
  group in a labelled box (every box the size of the biggest group's, or `boxes.cell`), the items flowing inside it with
  `flow.pad` (`[sides and bottom, top]`) kept clear, and the boxes flowing in `boxes.columns` columns; `{{key}}` in a label is the
  value of the group. An item with no key, or no value in the `by` field, is not drawn and is counted like an unplaced one.
- **Grid** — parts in order on a row of twelve columns, laid out to the width of the board's own container: one item
  per row below 600 pixels, six columns below 1024, twelve above. An item takes a `span` of the twelve, and optionally
  a fixed `height`; otherwise the widget's own. `"grow": true` gives its row the height the board's container leaves free under the last
  row, shared evenly among the rows that grow; `height`, or the widget's own, is then the least it takes, and a board too tall for its
  container scrolls as before. A board one item wide, and one whose container has no height of its own, does not grow. An item may hold a `canvas` of its own — the spatial panel of a mixed
  board, drawn fitted to its cell — or a `grid`, whose items span the cell's twelve columns and stack. An `each` part in it
  is as many items as its list has; a row they leave short is filled by the last of them.
  A canvas longer than its cell — an `each` part flowing down it, a day drawn across — is scrolled instead of shrunk with
  `"scroll": "y"`: `{ "canvas": { … }, "span": 8, "height": 360, "scroll": "y", "fixed": 40 }` draws it as wide as the cell and moves the
  rest of it up and down (`"x"`: as tall as the cell, moved across), by a wheel, a finger, a drag or the arrow keys; a part that takes the
  focus is scrolled to. `fixed` is how much of the canvas stays, from its top (its left, with `"x"`) and in its own units, with the parts
  that begin in it: a heading, a time scale. It needs a `height`, and does not zoom.
- **Links** join two parts:

  ```ts
  interface Link {
    from: string; to: string;
    of?: string;                 // the item it reads — for show, weight and {{field}} in its label
    show?: string;               // the field whose status colours it
    label?: string;              // fixed, or {{field}} of what it reads
    tone?: Tone;                 // its colour when it shows no status — idle when absent
    route?: 'straight' | 'orthogonal' | 'curved';
    width?: number;
    weight?: { field: string; bands?: number[]; map?: Record<string, number> };
    dash?: boolean;
    flow?: boolean | string                                // dots travel along it: always, or while this field is true
    arrow?: 'end' | 'start' | 'both'                       // fixed arrowheads
      | { field: string; map?: Record<string, 'end' | 'start' | 'both' | 'none'>; bands?: (string | number)[] };
  }
  ```

  A link that shows a status takes its tone, and its emphasis as the line's form — `hatch` dashed, `blink` dots that travel along it (a dotted line, still, for a reader who asks for less motion),
  `invert` thick. `orthogonal` runs with one turn between the two parts, as pipes and wiring are drawn;
  `curved` bows to the left of the way it runs, as flows on a map are drawn. `weight` reads the width from a field —
  an amount, not a status: bands from the width below the first number up (`[2, 8, 3.5, 15, 5]`), or a map of raw
  values (`"*"` for the rest). `flow` says something travels along it, from `from` toward `to` — `true` always, or the name of a
  field that is true while it does (a pump that runs). `arrow` puts arrowheads at the `end` (toward `to`), the `start` (toward `from`) or
  `both` — or reads them from a field when a flow reverses: a map of its words
  (`{ "field": "dir", "map": { "forward": "end", "reverse": "start", "*": "none" } }`) or bands of its sign
  (`{ "field": "power", "bands": ["start", 0, "end"] }` — zero falls in the band from 0 up, so map the word when zero
  should draw none). A direction is a meaning of the value, not a status, so it is read beside the status rather than
  through it.

Every part is placed by the layout — a part placed nowhere is refused.

### `elements` and `symbols` — a board's own drawings

```ts
interface ElementDefinition {
  template?: string;            // markup with {{prop}} holes
  style?: string;               // CSS for its own markup only, for what its class words do not say
  script?: string;              // or code, run in a sandboxed frame
  resources?: string[];         // the https:// origins a script loads from
  props?: Record<string, 'number' | 'string' | 'boolean' | 'list' | 'object'>;
}
```

An element is one of two: a **template** or a **script**. Names are lowercase letters, digits and hyphens; a part
`{ "as": "element", "element": "tank", "bind": { "level": "level" } }` places one. Draw as elements what gives the
board its face — the masthead, the figure read from across the room, the tile that repeats; charts and long tables are the
built-ins' work. A `bind` of `"<field>"` is the field's value (with a `state`, the label of its status),
`"<field>.status"` the status's name — a CSS class, `class="bed {{state}}"` — and `"<field>.tone"` its tone.

- **Template holes** — logic-less: `{{name}}` (a declared prop, or a dotted path into an `object` prop; every value
  escaped), `{{#list}}…{{/list}}` (repeated for each item, or shown once for any other value that is not empty — a number
  is a value, `0` too; inside it a name is looked up in the item first and `{{.}}` is the item itself),
  `{{^flag}}…{{/flag}}` (shown when empty: not there, `null`, `false`, an empty text or an empty list),
  `{{! comment}}`. `{{inlet | fixed:1}}` shows a number with that many digits after the point (0–6),
  `{{orders | grouped:0}}` the same with a comma every three digits. Nothing is computed inside the braces: numbers
  become a drawing through CSS — `style="--level: {{level}}"` and `height: calc(var(--level) * 1%)`.
- **Class words** — a template is styled by the utility classes of Tailwind CSS: `class="flex items-center gap-3 text-2xl
  font-bold"`. The colours are the skin's names — `ink`, `paper`, `muted`, `rule`, `surface`, `accent` — with `white`, `black`, the
  board's statuses and the tones, each with an opacity (`bg-ink/10`); the fonts are `font-sans`, `font-display` and `font-mono`,
  the skin's; `rounded` is the skin's radius. A value outside the scale goes in brackets (`text-[72px]`, `bg-[#fff3d6]`). There are
  no breakpoints: a board has no window to be as wide as. Only what a template uses is made into CSS, in the viewer; the compiler is
  loaded by the first board that needs it.
- **The status an element is in** — `tone` is its colour: `text-tone`, `bg-tone/10`, `border-tone`. `<status>:` before a word keeps
  it to that status: `down:line-through`. Nothing is bound for it: it is the status of the one field with a `state` the part reads —
  the part names it, `"state": "<field>"`, where several have one — and inside a list whose `items` have a `state`, each item's own.
  A status's `emphasis` is drawn with its colour. `bg-<status>` is a status's colour wherever the element is, as in a legend.
- **Looks** — `skin.looks` names words used more than once: `{ "label": "font-mono text-xs text-muted" }`, then `class="label"` in any
  template. A look may use another.
- **CSS** — `style` is for what no word says, and wins over the words. A class it has a rule for is the element's own, whatever the
  vocabulary calls by that name.
- **Markup policy** — HTML text and structure tags, `img`, and SVG shapes, text, gradients, patterns, symbols and
  filters. No `script`, `style`, `iframe`, `a`, form or `foreignObject`; no event handler attribute; a URL (`href`,
  `src`, CSS `url()`) only to a fragment of the markup (`#id`) or an inline image (`data:image/…`); no `@import`. The
  renderer applies the same policy again after filling the holes, so a value cannot add what the template did not.
  A template element loads nothing from another origin.
- **Theme** — the board's tone reaches the markup as CSS variables: `--u-widget-bg`, `--u-widget-surface`,
  `--u-widget-text`, `--u-widget-text-secondary`, `--u-widget-border`, `--u-widget-primary`, `--u-widget-positive`,
  `--u-widget-negative`, `--u-widget-warning`, `--u-widget-font-family`, `--u-widget-font-mono`. The theme sets every
  one of them, so a fallback in the markup's CSS — `var(--u-widget-bg, #f6f4ef)` — is never drawn (a skin that names the
  token replaces the theme's colour; nothing else does): write the colour itself to keep it fixed. `check` says so as
  advice. A picture written as a `url("data:image/svg+xml,…")` is an image and reads no variables, so there the
  fallback is the colour drawn. A template is drawn
  in an isolated root of the page: its CSS reaches only its own markup, the page's does not reach in. Its root fills
  the part's box, every size in it includes its padding and border, and nothing it draws reaches past that box.
- **Symbols** — SVG drawings the board defines once (`{ "viewBox"?, "path": "M … Z" }`), drawn by a `marker`'s
  `symbol` and by any template element with `<use href="#name">`, in the colour around it.

**Script elements** run in a frame of their own: `<iframe sandbox="allow-scripts">`, whose document the board's
server builds from the saved definition. The frame has an origin of its own — it cannot reach the page, its storage or
the viewer's session — and no network: its data arrives as its props. Its code reads them through `ub`:

```js
ub.onProps((props, appearance) => draw(props));   // now, if props have arrived, and on every change
ub.emit('open-details');                          // an event the board's triggers can listen for
ub.emit('pick', { id: 'P1' });                    // with a value (JSON, up to 2,048 characters), also an `onInput` of the host
ub.reportError(error);                            // shown on the element's box
```

It loads from an origin only when it lists it in `resources` and the host allows it (`elementOrigins` on the viewer —
none by default; a U-Board server sends the origins its installation allows with every board). The frame loads when
the element nears the screen. A U-Board server serves the element's code with each loop bounded in time: a loop that
runs a second without finishing throws, reported like any error. The page asks a running frame every two seconds
whether it still answers, and removes one that has left a question unanswered for six seconds, with a notice on its
box. That keeps the page usable where the browser runs the frame in a process of its own, as Chrome and Edge do with
site isolation; a browser that runs it with the page (Firefox, Safari) is held by such code too — so an element's code
must always return. A server that serves each definition from an origin of its own (`UBOARD_ELEMENT_FRAME_ORIGIN`)
keeps the board's other script elements apart from it in Chrome and Edge. The console opens a board without running its
script elements at `…/boards/<id>/edit?scripts=off`, to fix such code. The viewer's `elementFrames` says where the
frames are served — `/api/element-frames/<board id>` on a U-Board server, which answers
`/api/element-frames/<board id>/<element>/<definition hash>` only while the saved board defines that element exactly
so (`{definition}` in the address is replaced by `elementFrameLabel(hash)`, for frames served from an origin per
definition). Without `elementFrames`, a script element shows a notice in its box.

### `triggers` — what the board does

```ts
interface Trigger {
  on:
    | { event: 'click'; part: string }                                  // clicked, or activated from the keyboard
    | { event: 'element'; part: string; name: string }                  // its element raises `name`
    | { event: 'enter' | 'leave'; part: string; field?: string; status: string }
    | { event: 'open' };                                                // the board is first drawn
  when?: { part: string; field?: string; status: string | string[] };   // only while the part is in one of these
  do: Array<
    | { action: 'open-link'; url: string }      // a new tab
    | { action: 'focus'; part: string }         // bring a part into view
    | { action: 'emit'; name: string }          // hand the host an event
    | { action: 'go-to-board'; board: string; variables?: Record<string, string> }  // ask the host to show another board
    | { action: 'set-variable'; variable: string; value: string }  // on a click or a press: give a variable of the board a value
  >;
}
```

A part's status is the state of one of its fields — `field`, or the part's own state (a status card's, a part's
`state` option) when left out. A part made per item is named per item (`"pumps/P1"`). Triggers only show, move and
tell: nothing a trigger does writes to the systems a board reads.

- `open-link` opens an `https://` address or a path on the installation the board is served from (`/…`, never `//…`)
  in a new tab, with no opener. `{{part}}`, `{{status}}` and `{{board}}` in it are filled in, each URL-encoded — a
  part's values are not.
- A trigger's `on.part` may be the id of an `each` part: one trigger per item the data has, each about its own item
  (`click`, `element`, `enter` and `leave`; `when`, `focus` and `go-to-board` still name one part). Its `open-link` `url`
  may then hold `{{key}}`, the item's key, and `{{field}}`, a field the data declares (read where the field says it
  lives), each URL-encoded as one component. The address (scheme, host and port) is written out — the holes go in the path,
  query or fragment, so no data value chooses where such a link goes — and `linkOrigins` still applies to the result. An item
  with no text, number or boolean for a field gets no link. A variable whose value no list in the board names (`options` read
  from a data, or a `kind`) is kept out of the address the same way.
- An address an item holds is opened by writing its field alone: `"url": "{{href}}"`, on a click on a part made per item or on
  a row. The data then chooses where the link goes, so it opens only at an origin the host names in `linkOrigins`, and nowhere when
  the host names none. The value is a whole address with no user name or password in it: `https://`, or `http://` on the viewer's
  own machine (`localhost`, `127.x.x.x`, `[::1]`). Nothing in it is filled in. A part made per item whose address may not open is not offered as a button;
  a table, a list or a chart cannot tell before an item is clicked, so its items are offered once the host names an origin, and a click on
  a row whose address may not open does nothing.
- A click on a `table` or a `list` is on one of its rows when what it does names a field of the row: `{ "on": { "event": "click",
  "part": "pumps" }, "do": [{ "action": "set-variable", "variable": "pump", "value": "{{key}}" }] }` chooses the pump of the row
  clicked, and `"of": "pumps[$pump].readings"` beside it draws that pump's own list. `{{key}}` and `{{field}}` are the row's, as for
  an `each` part, in `open-link`, `set-variable` and `go-to-board`; the data needs a `key` for `{{key}}`. The rows are then what is
  pressed — by a pointer, or with the arrow keys and Enter — and not the part: its search, sort and pages still work. A part's click
  triggers are all about its rows or all about the part, not both. The row chosen is not marked in the table.
- A click on a `chart.bar`, `chart.line`, `chart.area` or `chart.waterfall` is on one of its categories by the same rule: what it does names
  `{{key}}` or a `{{field}}`, and the item under that place on the axis is handed on. The whole band over a category is pressed, not its mark
  alone; with the keyboard the chart is one stop, the arrows move and Enter chooses. Where the click sets a variable, the category
  of the item the board is drawn at is picked out, whatever set it. In a chart split by `color` a category is several items, so a click on it
  hands on only the field on its axis (`x`). Which series was pressed is not told, and a chart over a number axis (`"xAxisType": "value"`)
  has no categories to click.
- `set-variable` gives one of the board's `variables` a value, and what reads it is drawn again: tiles that choose what the
  chart beside them shows. Only a `click`, or a press on a region a template element marks, does it, so a board never changes what it shows on its own. `value` is written out — one of
  the variable's options, or a value of its `kind` — or, on a part made per item or on a row, holds `{{key}}` or `{{field}}` of the item
  clicked: `{ "on": { "event": "click", "part": "pumps" }, "do": [{ "action": "set-variable", "variable": "pump", "value": "{{key}}" }] }`.
  The part whose value the board is drawn at is marked as `highlight` marks, and is a pressed button to assistive technology. The choice is
  the viewer's own: it is not kept in the board, and another viewer of the same board does not see it.
- `go-to-board` may give the board gone to its `variables`, by name — from a list to the detail of the item clicked:
  `{ "action": "go-to-board", "board": "pump-detail", "variables": { "pump": "{{key}}", "day": "{{$day}}" } }`. A value is
  written out, or holds `{{$name}}`, the value of one of this board's variables, or, on a part made per item, `{{key}}` or
  `{{field}}` of the item. An item with no text, number or boolean for a field gets no trigger. A name the other board does
  not declare is ignored there.
- `enter` and `leave` fire on a change between two draws of one viewer, never on the first draw — `open` is for that — nor on a
  part that reads something else than before because a variable changed.
- A part with a `click` trigger becomes a button: Enter and Space press it. A drag that starts on it pans the board and
  presses nothing. It is a button only while a click trigger of it can run — one whose `when` does not hold now leaves the
  part as it is, neither focusable nor a button, until it does. Its name is its caption; without one, a template element is
  named by the words its drawing shows (an `aria-label` or `alt` counts), whatever its markup starts with, and any other part by its id — in a grid, a prepared widget by what it shows.
- An element has no state of its own: a trigger names the `field` whose status or tone the element binds —
  `"when": { "part": "heat", "field": "level", "status": "alarm" }` with `"bind": { "level": "level.status" }`.
- An element raises an event with `ub.emit(name)` in a script element, or, in a template, from a region marked
  `data-ub-event="name"` that is clicked; a marked region some trigger listens for is focusable and a button to
  assistive technology, and Enter or Space raise its event.
- A region may say what it is about with `data-ub-value` beside `data-ub-event`, written from the row it is drawn for:
  `{{#rows}}<li data-ub-event="pick" data-ub-value="{{id}}">{{name}}</li>{{/rows}}`. What the trigger does then holds
  `{{event.value}}`, the value of the region pressed, in `set-variable`, in the `variables` of a `go-to-board` and in the path, query or
  fragment of an `open-link`: `{ "on": { "event": "element", "part": "card", "name": "pick" }, "do": [{ "action": "set-variable",
  "variable": "pump", "value": "{{event.value}}" }] }`. A region whose value is empty, or longer than 200 characters, does nothing there. Where a
  press sets a variable, the region whose value the board is drawn at carries `data-ub-chosen` — ringed, unless the element's CSS gives
  `[data-ub-chosen]` a look of its own — and is a pressed button (`aria-pressed`) to assistive technology, or a selected or checked one where
  its `role` is an `option`, a `tab`, a `row` or a `radio`. The list is not drawn again for a choice: it stays where it was scrolled.
- A trigger fired by a state change (`enter`, `leave`) or by an event a script element raises fires at most once a second, so a value hovering at a band's edge, or an element raising events in a loop, cannot drive it without end. A `click`, and a press on a region of a template, is not limited — every press is heard.

The viewer runs them; `BoardAuthoring` runs them in View only. Both take the host's side:

| Prop | |
|---|---|
| `boardId` | The board's id — what `{{board}}` becomes, and what the events it hands the host name. |
| `onTrigger(event: BoardEvent)` | An `emit`: `{ name, board?, node?, state? }` — the event's name and the part and status it came from, never a value. |
| `onInput(input: BoardInput)` | A person typed into an input widget of the picture or confirmed on it (a `form`, a `confirm`): `{ type: 'change', part, name, value }` for an edited field, `{ type: 'submit', part, values }` for a submit (a confirm or a pick: `{ value }`), `{ type: 'element', part, name, value }` for an event a script element raised with a value (`ub.emit(name, value)`). A picture a host draws itself (`ViewerPage`'s `document`) can hold an input widget; the board language offers no input kind of its own, so a board drawn by `BoardView` is heard only through its script elements. The board tells and writes nothing — it is not a binding, and nothing reaches a data source; whether to ask for a confirmation, where the values go and who may send them is the host's. Without it an input part shows, and its values go nowhere. |
| `onNavigate({ board, variables? })` | A `go-to-board`, with the values it gives that board's variables — what its `BoardView` takes as `variables`. A value may come from the data: encode it as one component when it goes into an address. Without it, nothing happens: the viewer does not go anywhere on its own. |
| `onVariable({ variable, value })` | A `set-variable`. `BoardView` has already drawn the board at the value, and holds it until the host's `variables` give that variable another; a host listens to keep the choice — in its address, say. `ViewerPage` draws a document made at given values, so there the host answers with the document for the new ones; without it nothing happens. |
| `linkOrigins` | The origins an `open-link` may open besides this installation's paths, each a scheme, a host and a port when it has one, with nothing after (`https://records.example.com`). Left out: any `https` address the board's author wrote, and none that came from the data (`"url": "{{field}}"`). One list holds for both. |

A host points at parts for a moment — those an answer beside the board is about — with `pointAt`, on `BoardView` or `ViewerPage`:

```tsx
<BoardView board={board} adapters={adapters} pointAt={{ parts: [{ id: 'chip/AHU-3', label: '1' }, { id: 'valve' }] }} />
```

| `pointAt` | |
|---|---|
| `parts` | The parts by id — `chip/AHU-3` for one a part makes per item, `chip` for all of them — each with an optional `label`, a few characters shown at its corner in the same size at any zoom. One the board does not draw is passed over. |
| `dim` | Fade the other parts. Default `true`. |
| `reveal` | Move the view to them: a canvas to all of them at once, a grid to the first named. Default `true`. A canvas goes back to where it was when the pointing ends, unless the reader has moved it since. |

It is this screen's alone: the board is not changed, and `null` (or leaving it out) ends it. A canvas's lines and background are not faded. Say in words
what is pointed at — a screen reader is not told of the ring.

The view of a canvas board has two more `ViewerPage` options:

| Prop | |
|---|---|
| `contextMenu` | A right click over the board (and the ContextMenu key, Shift+F10) opens «zoom in / zoom out / fit to view», and `0` fits it. Default `true`; `false` for a board that is only to be looked at. The browser's own menu stays on a link, an input, selected text, and with Shift held. |
| `zoomButtons` | Draw the zoom buttons above a canvas board. Default `false`; a finger pinches. |

## Checking a board

A board that comes from outside your own code — a file, a request body, an assistant's output — is checked before
anything stores or draws it. The hosted server applies the same check to every board it stores, and the MCP server's
`validate` to every board it is given.

```ts
interface BoardIssue { at: string; message: string; hint?: true }
function validateBoard(board: unknown): BoardIssue[];

interface BoardFinding { path: string; message: string }
interface BoardCheck { issues: BoardFinding[]; advice: BoardFinding[] }
function checkBoard(board: unknown): BoardCheck;

function boardSchema(): object;   // JSON Schema 2020-12
```

- `validateBoard` checks the language — every section, kind, option, field name, mapping, layout entry, link, element
  definition (template holes, markup policy) and trigger — and answers every problem, each at an RFC 6901 JSON Pointer
  into the board (`""` is the board itself), with what to do instead where there is something to say:

  ```ts
  validateBoard({ parts: { a: { as: 'stat', of: 'equipment/PR-01' } }, layout: { kind: 'grid', items: ['a'] } });
  // → [{ at: '/parts/a/of', message: 'an item of data is written "equipment[PR-01]" — "/" is only in the ids of parts "each" makes' }]
  ```

  An entry with `hint: true` is advice, not a problem.
- `checkBoard` is what a board meets before it is stored: the language, and then that it draws — a part the renderer
  cannot draw is refused when it is written, not on the page that shows it. `issues` are what it is refused for; with
  none, `advice` is what could be written better.
- `sourceAdvice(board, sources)` — the data reads whose `from` names none of the given data sources (`{ id, name }`),
  each saying which id to write when it names a source by its name. Advice, not a refusal: a source may be removed after
  a board reads it.
- `boardSchema()` — the same rules a JSON Schema can say, generated from the lists the validator reads.
- `boardRulebook()` — the language as Markdown, for an assistant that writes boards: generated from the schema and the
  part kinds, with `RULEBOOK_EXAMPLE`. It is where to look for what a part kind takes — a bar chart's `stack`, for one;
  `boardSchema()` has the structure of a board, not each kind's options.

## Drawing a board

```ts
type ValueReader = (adapter: string, ref: unknown) => Promise<{ value?: unknown }>;
function readerOf(adapters: readonly Adapter[]): ValueReader;
function pictureOf(board: Board, read: ValueReader): Promise<ViewDocument>;
function toViewDocument(board: Board, options?: {
  keysOf?: (data: string) => readonly string[];                // the keys of a grid's items
  rowsOf?: (data: string) => readonly unknown[];                 // the items, for a canvas placing a part by their fields or by a rule
  // how many items of a part were left out, and a frame that would place them all
  onUnplaced?: (part: string, count: number, frame?: [number, number, number, number]) => void;
}): ViewDocument;
```

The renderer draws a board through its picture (below). `pictureOf` makes it, reading through `read` which items a list
has — a grid laying out a part per item lays out one item per key; a canvas names its items where it places them, or
takes them with their fields when it places a part by those (`drawBoard` answers the picture, how many items each such
part left out, and — `unread` — which lists gave no answer, with the reason).
`readerOf(adapters)` reads each reference through the adapter it names, and nothing for one there is none of. `toViewDocument`
is the same without reading, given the keys; it throws `PictureError` (with the board pointer `at`) for a board that
does not draw. `keyReadsOf(board)` lists the reads that give those keys, `keysIn(board, data, value)` the keys in a
read value, `readKeys(board, read)` both, and `dataReadOf(board, data)` how a board reads one of its data whole.
`elementDefinition(definition)` is an element as its picture draws it — what a server answers a script element's frame
with.

### `withBase(board, base)`

```ts
interface BoardBase {
  board?: { theme?; accent?; skin?; fonts? };
  statuses?; symbols?; elements?; presets?; data?;
  open?: string[]; // places a board may say for itself, e.g. '/data/view/path'
}
function withBase(board: Board, base: BoardBase): Board;
function differsFromBase(board: Board, base: BoardBase): string[]; // where the board says something else than the app
```

What an app decides for all its boards, laid over one as it is opened: each status, symbol, element, preset and data read in `base`, and each
member of its `board`, is the app's by its name — the rest is the board's. A board keeps a copy, so it is whole when it is exported or shared; where the
app opens it, a change to `base` is seen on boards saved before it. At a place in `open` the board's own value stays. `BoardView` takes `base` as a
prop, and a `DocumentBoardStore` as an option, which also refuses an assistant's change to what is the app's. A board drawn without the
base (an exported file) shows its copy, as of when it was last saved. `differsFromBase` lists the names whose copy is not the app's value — an older copy, or a thing
the board had under that name before the app did — for a host that wants to say so. `baseNames(base)` gives the app's places, and `isOfBase(base, pointer)` whether one is among them.

`BoardView` (from `@iyulab/u-board/viewer`) does all of this for a host, and redraws when the board changes. Its `variables` prop gives the
board's variables the values the host chose (`variables={{ line: 'L2', day: '2026-11-03' }}`); it redraws when they change, and reads a value that
is not one of a variable's options, or not of its kind, as the variable's default.

A canvas with thousands of parts draws them as page elements, and a browser pays for each one every time the view moves
(measured: a board of a thousand parts costs about five times what one of a hundred does, on a slowed processor). So
`BoardView` and `ViewerPage` leave out the parts that lie well outside the view once a board has more than 500 of them, and
build them again as the view nears; set `cullParts` to a number to change that size, to `true` to always do it, or to `false`
never to. A smaller board is whole in the page, as a screen reader and the Tab key meet it; a larger one is met as far as the
view has reached. A script element, which holds a frame with state of its own, is never left out.

Cutting what lies outside the view does not help when thousands of parts are *in* it — a zoomed-out view of a large site. There the
parts cost the browser more than any one of them can be made to cost less, so once more than 500 markers are in the view, `BoardView`
and `ViewerPage` draw them as points on the canvas instead — each marker's shape, in its status's colour, with a ring around one whose
state blinks or has an outline, and a dashed (stale), double (stale because the source is behind, `lagging`) or dotted (disconnected) edge around one whose value is
not current, as its frame would show — and take them out of the page. Set `summarizeParts` to a number to change that count, to `true` to
always do it, or to `false` never to. While markers are points they take no click, hover or focus, and a screen reader is told so
(`labels.partsSummarized`); zoom in until fewer are in the view (summarizing stops below 0.8 × the count) and they are parts again.
Only markers are drawn as points — a widget, a chart, a label or an element of the board's own stays a part of the page.

## The `Adapter` contract

```ts
interface Adapter {
  readonly id: string;
  resolve(ref: unknown): Promise<ResolvedBinding>;
  readonly attribution?: Attribution;
  readonly sample?: boolean;
}

interface Attribution { text: string; url?: string }
```

- `id` — what a data read's `from` names to select this adapter. A board can read from several; the viewer is given all
  of them and routes each read by this id.
- `resolve(ref)` — reads one reference to its current value. For a read with a `path`, `ref` is the HTTP connector's
  reference ([`HttpRef`](#httpref)); for a read with a `ref`, the board's own `ref`, whatever shape this adapter
  defines. Returning a rejected promise (a thrown error, a network timeout) is a valid outcome, treated as no matching
  adapter: the value is left unread and its quality is `disconnected`. One read failing never fails the others. To say
  *why* there is no value, return `{ value: undefined, quality: 'disconnected', reason }` instead of rejecting. Only the
  adapter knows whether the value a reference points at was there, so reporting `address` when it was not is its job.
- `attribution` — optional: how the adapter's source asks to be credited where its data is shown (an agency and its
  open-data portal — a license often makes it a condition of use). The viewer names the credit of every adapter a board
  reads, once each, on a line under the board; `url` becomes a link when it is http(s). `attribution={false}` leaves the
  line to the host.
- `sample` — optional: the adapter's values are example data, not a live source's; a board that reads it says so on
  that line, so no one reads made-up figures as real ones.

### `ResolvedBinding`

```ts
interface ResolvedBinding {
  value: unknown;
  quality: ConnectionQuality;
  reason?: QualityReason;
  message?: string;
  observedAt?: string; // ISO 8601
  unchangedSince?: string; // ISO 8601
  meta?: Record<string, string | number | boolean>;
}
```

What `Adapter.resolve()` returns — the current value, how current it is, and, when it is not `live` and the adapter can
tell, why. `reason` is ignored on a `live` reading. `observedAt`, when the adapter knows it, is when `value` was obtained
from the source: the time of this reading for `live`, of the last successful one for `stale` — what tells a last-known
value of seconds ago from one of days ago. It is ignored on a `disconnected` reading. The hosted HTTP connector reports
the time the source gives (the read's `time`), else the time it read the source. `message`, on a reading that is not
`live`, says what went wrong in words for whoever can fix the read or its data source — for `source`, what the source
itself said. The hosted server sends it to signed-in members and to API tokens, never through a share link.
`unchangedSince`, when the adapter knows it, is when the value last became what it is — what a field's `unchanged` is judged by; not when it
was observed, which is `observedAt`.
`meta` is what the adapter knows about the value beyond how current it is — where it came from, whether it was read or worked out, what
it went through — under names of the host's own (the board does not interpret them): a viewer shows it as lines in the part's tooltip,
after how current the value is (`ResolvedWidget.meta`, per bound prop). It is not a binding, a state rule does not read it, and it is not
in what a screen reader is told. Only words, finite numbers and yes/no values are kept, at most 16 entries, long names and words clipped;
it is ignored on a `disconnected` reading. The hosted server never sends it through a share link — a note beside a value is for the
host's own screens.

### `ConnectionQuality`

```ts
type ConnectionQuality = 'live' | 'stale' | 'disconnected';
```

- `live` — the adapter reached the source system just now.
- `stale` — the value shown is not current (unless its reason is `lagging` or `unchanged`, the part's drawing is faded and without colour): the adapter could not reach the source and shows a previously-live value
  as last-known, or the source answered with its latest value and that is older than the read expects of it (reason
  `lagging`) or has stayed the same for longer than the field allows (reason `unchanged`).
- `disconnected` — no value has been reached (no matching adapter, the adapter rejected, the source could not be
  reached, or it answered without the value the read points at).

This is deliberately narrower than a full alarm model (priority, acknowledgement, shelving) — see
[`concepts.md`](concepts.md) ("Data"). A `stale` reading comes from the adapter itself (one that is `unchanged`, from the time the adapter gave): resolving has no memory
of past calls, so an adapter that wants to report `stale` tracks "have I seen this value before, and can I still reach
the source" itself.

### `QualityReason`

```ts
type QualityReason = 'transport' | 'auth' | 'address' | 'format' | 'source' | 'throttled' | 'lagging' | 'unchanged' | 'pending';
```

Why a value is not `live`, reported by the adapter when it can tell. Each names a different fix, so an operator reading
"disconnected" knows where to look:

- `transport` — the source could not be reached (network, timeout, server error).
- `auth` — the source refused the credentials.
- `address` — the source answered, but not with what the read points at (an unknown path, an empty result, a renamed
  field). The board needs attention, not the network.
- `format` — the source answered in a form the read cannot use: XML or HTML where JSON was needed, or a time it cannot
  read. How the source is asked needs attention (many APIs answer JSON only when asked, with a parameter such as
  `returnType=json`).
- `source` — the source answered with success (HTTP 200) but said in its answer that it could not serve the request: a
  key it does not accept, a query it rejects, a spent quota. What it said (`message`) is the fix. The HTTP connector
  reports it for a data source whose owner said where the source writes such a status
  ([`sourceErrorIn`](#sourceerrorin)).
- `throttled` — requests are being rate limited.
- `lagging` — the source answered, but its latest value is older than the read's `fresh`: the source has stopped or
  fallen behind updating — neither the network nor the board needs attention.
- `unchanged` — the source answered with a value it calls current, and it has been the same for longer than the field's `unchanged` allows:
  what measures it may be stuck. Its age is told from when it last changed (`unchangedSince`), not from when it was observed. A value that is late as well is `lagging`.
- `pending` — the source is being read and has not answered yet, with no earlier answer to show meanwhile. Nothing
  needs fixing: the viewer asks for it again within seconds, polling or not, until it is no longer `pending`.

A reason annotates `quality`; it never changes it. A value with no matching adapter, or whose adapter rejected, carries
no reason — the core cannot tell a misconfiguration from a host that simply did not provide that adapter.

### Describing connection quality

```ts
interface QualityText {
  quality: Partial<Record<ConnectionQuality, string>>;
  reason: Record<QualityReason, string>;
  age: (elapsedMs: number) => string;
  brief: {
    quality: Partial<Record<ConnectionQuality, string>>;
    reason: Record<QualityReason, string>;
  };
}
const DEFAULT_QUALITY_TEXT: QualityText; // the English words, age by ageText('en')
function ageText(locale: string): (elapsedMs: number) => string;
function worstQuality(quality: Record<string, ConnectionQuality>): ConnectionQuality | undefined;
type QualitySummary = Pick<ResolvedWidget, 'quality' | 'reasons' | 'messages' | 'observedAt'>;
function describeQuality(
  widget: QualitySummary,
  options?: { text?: QualityText; now?: number }
): string | undefined;
```

The words the shipped renderer uses, for a host that renders its own UI from a resolved picture. `worstQuality` is the
least current of a widget's bindings (`disconnected`, then `stale`, then `live`). `describeQuality(widget)` is one line
of text for a `ResolvedWidget` — the renderer's tooltip and screen-reader announcement — or `undefined` when every
binding is `live`. It names the cause when the adapter reported one, what the adapter said about it (`messages`, one line of at
most 160 characters, after the cause), and, for a `stale` value with an `observedAt`, how long ago it was obtained:

```ts
describeQuality({ quality: { 'data.value': 'disconnected' }, reasons: { 'data.value': 'address' } });
// → 'disconnected — no value has been reached (bound value not found at the source)'
describeQuality({
  quality: { 'data.value': 'disconnected' },
  reasons: { 'data.value': 'address' },
  messages: { 'data.value': 'the time field "/updatedAt" (observedAtPath) is not in the item' },
});
// → 'disconnected — no value has been reached (bound value not found at the source: the time field "/updatedAt" (observedAtPath) is not in the item)'
describeQuality({
  quality: { 'data.value': 'stale' },
  reasons: { 'data.value': 'transport' },
  observedAt: { 'data.value': '2026-10-04T11:55:00Z' },
}, { now: Date.parse('2026-10-04T12:00:00Z') });
// → 'stale — showing last known value (data source unreachable, 5 minutes ago)'
```

The age is measured when the text is built (`now`, default `Date.now()`), so text that stays on screen should be rebuilt
as the widget re-resolves — the shipped components do on every refresh. When several bindings are at fault, the text
breaks them out per prop path, separated by `;`. `live` has no label on purpose: normal operation is not announced, only
departures from it.

The shipped renderer also marks a part whose headline value is not current with a few visible words on a tag just above
its frame — for a screen nobody hovers over or listens to, such as a wall display. They come from `brief`: the cause when
the adapter reported one ("Source behind" for `lagging`, "No reply from source" for `transport`), else the state, and for
a `stale` value how long ago it was obtained — "Source behind · 3 minutes ago". Assistive technology hears the full
`describeQuality` text instead. Pass `text` to describe quality in another language; `ageText(locale)` builds the `age`
words from the platform's relative-time formatting — `ageText('ko')` reads "5분 전". The shipped components take the same
words through their `labels` prop (`labels.qualityText`).

`observedAt` is stamped on the source's side, so the age is only as right as the two clocks agree. On a machine whose
clock may drift (a screen left running unattended), measure against the source's clock instead: the shipped components
take it as `clock`. The same clock is the moment a state that follows the time (`relative`) is measured from, so an unattended
screen with a drifted clock still says «now» and «next» by the source's time.

```ts
interface ServerClock {
  now: () => number; // the server's current time; this machine's until a response has carried a Date
  observe: (response: { headers: { get(name: string): string | null } }, sentAt: number) => void;
}
function serverClock(): ServerClock;   // from @iyulab/u-board/viewer
```

`serverClock()` estimates a server's clock from the `Date` header of its responses (RFC 9110): hand it each response with
the `Date.now()` the request was sent at, and pass `now` on as the clock. A response without a readable `Date` changes
nothing — a cross-origin response does not expose it unless the server lists it in `Access-Control-Expose-Headers`.

## Where a board's media may load from — `setMediaOrigins(origins)`

```ts
function setMediaOrigins(origins: readonly string[] | null): void;   // from @iyulab/u-board/viewer
function getMediaOrigins(): readonly string[] | null;
```

An `image`, `gallery` or `video` part, a card's picture and a list's avatar ask the browser for the address the board gives as
soon as they are drawn — and the address of a picture can carry what the board read. A board an assistant wrote is not input a
host can vouch for, so a host lists the origins media may come from: `setMediaOrigins(['self', 'https://cdn.example.com'])`
(`'self'` is the page's own origin, where a relative address points; `[]` allows nothing). A part whose address is outside the
list is not requested; it draws its `alt` text where the picture would be. `null`, and never calling it, limit nothing.

The picture a board is drawn on (`canvas.background`) answers to the same list: outside it, the board is drawn on an empty
background and `ViewerPage` says so beside the view controls (`labels.backgroundBlocked`; `toCanvasKit` returns
`backgroundBlocked: true`). An inline image (`data:image/…`) makes no request and is always drawn. `mayLoadBackground(src)`
from `@iyulab/u-board/toolkit` answers the same question for a host that draws a background itself.

The setting belongs to the page, not to one viewer — it is the widget library's own, which the viewer draws with, re-exported
here so a host sets the one the viewer reads. Call it once, before the first board is drawn; a part already on screen keeps what it
drew until it next renders.

## Changing a board — `applyJsonPatch(board, patch)`

```ts
function applyJsonPatch<T>(document: T, patch: unknown): T;   // patch: JsonPatchOperation[]
function getByPointer(document: unknown, pointer: string): unknown;
```

A board is changed on the server by a JSON Patch (RFC 6902) against its revision. `applyJsonPatch` applies one —
entirely or not at all, a new value, the given board untouched; a failing operation throws `JsonPatchError` with its
`index`. A `replace` keeps a member where it stands among the others. `getByPointer` reads the value at an RFC 6901
JSON Pointer.

## The picture — `@iyulab/u-board/picture`

The picture is what the renderer draws: a board turned into widgets with their places and bindings. Nobody writes one —
`pictureOf` makes it — but a server computing a board's state, or an assistant looking at what a board draws, reads it.
It reaches no package at runtime.

### `ViewDocument`

```ts
type ViewDocument = CanvasView | GridView;   // told apart by `kind`
```

A `CanvasView` holds a background, `nodes` (each `{ id, x, y, width?, height?, widget }`), `connectors` between them and
`decorations`; a `GridView` holds `items` in order — each a widget, or a `canvas` of its own. Ids are the board's: a
part's id, `<part>/<key>` for a part made per item, `<group>/<part>` inside a group. `placedIn(picture)` returns every
placed widget of either kind (`placedAt` with its JSON Pointer); `isCanvasItem` tells a grid's canvas cell from a widget.
`nodeSize(node)` is the box of a node placed without one (`DEFAULT_NODE_WIDTH` × `DEFAULT_NODE_HEIGHT`, or its
element's).

```ts
interface Widget { type: string; props?: Record<string, unknown>; bindings?: Record<string, Binding> }
interface Binding { adapter: string; ref: unknown; at?: string; map?: ValueMap; itemFields?: Record<string, ItemField>; text?: string; scalar?: boolean; list?: boolean }
```

A widget's `type` is a widget of the widget library, or a drawing of U-Board's own (`element:<name>`); `bindings` map a
dotted path into `props` (`'data.value'`) to where its value is read. At resolution each value is written into `props`
at its path — copying, never mutating — so the static `props` keep the defaults for what is unbound or `disconnected`.
A binding's `map` is the board's mapping as the picture writes it (`applyValueMap(map, value)`), `itemFields` what each
row of a list gains (`withItemFields`), `text` a value written into a text (`writeText`). An `ItemField`'s `from` is the
item's key, or — when it starts with `/` — a JSON Pointer into the item (`/properties/mag`), so a field that lives deeper
in an item gains a name the widget reads it by; an item without it gains nothing to show. A binding marked `scalar` is a
value the widget shows as a text or a number: a reading that is an object or a list is no value for it, so it is read as
`disconnected` for the reason `format` (the `message` says where in the answer the value has to be named) and the prop keeps
its static value — it would otherwise be drawn as `[object Object]` with its quality `live`. The picture marks what a part
shows (a figure, a reading, a state's word), and not what takes a structure (an element's data). A binding marked `list` is the
rows of a widget that draws a list: a reading that is anything but an array — an object keyed by names — is `disconnected` for the
reason `format` in the same way, where the widget would draw its own error with the quality `live`; `null` is taken as it comes.

### `resolveDocument(picture, adapters)`

```ts
function resolveDocument(doc: ViewDocument, adapters: readonly Adapter[]): Promise<ResolvedViewDocument>;
function resolveWidget(widget: Widget, adapters: readonly Adapter[]): Promise<ResolvedWidget>;

interface ResolvedWidget {
  type: string;
  props: Record<string, unknown>;
  quality: Record<string, ConnectionQuality>;
  reasons?: Record<string, QualityReason>;
  messages?: Record<string, string>;
  observedAt?: Record<string, string>;
  unchangedSince?: Record<string, string>; // of the bindings marked `unchanged`
}
```

Resolves every widget's bindings — and on a canvas every connector's (`resolveConnector`) — against the given adapters,
and returns the same picture with every `widget` a `ResolvedWidget`: its static `props` merged with every binding whose
reading has a value to show (`live`, or `stale` with its last-known value), `quality` per bound prop path (only props
that had a binding carry one), and the `reasons`, `messages` and `observedAt` the adapters reported (a `messages` entry is the adapter's own words for whoever can fix the binding; a binding whose `at` or `derive` finds nothing says so there too). A `disconnected` reading is never
merged, even if the adapter returned a value. `bindingsIn(picture)` yields every binding with the JSON Pointer of what it
fills — the one walk for whatever needs to know what a board reads.

### `boardStateOf(resolved, { now, revision? })`

```ts
function boardStateOf(doc: ResolvedViewDocument, options: { now: number; revision?: number }): BoardState;

interface BoardState {
  evaluatedAt: string; // ISO 8601
  revision?: number; // of the board, when the caller knows it
  parts: Record<string, PartState>;
}
interface PartState {
  state?: string;
  quality?: ConnectionQuality; // the worst among its bindings
  reason?: QualityReason; // why it is not live, when known
  observedAt?: string; // the oldest observation of its data
}
```

What a resolved board shows, part by part — no values. For example:

```json
{
  "evaluatedAt": "2026-10-16T09:00:00.000Z",
  "revision": 7,
  "parts": {
    "pump": { "state": "down", "quality": "stale", "reason": "transport", "observedAt": "2026-10-16T08:40:00Z" },
    "title": {}
  }
}
```

A part's `state` is the status of the field it is drawn in — a status card's own (its `state`, else the first field it
shows that has a status), a part's `state` option, else the first field it shows that has one — whether a trigger reads
it or not; a trigger that reads another field's status names that one. A part with no such field has no `state`.

The viewer hands it to its host through `onBoardState` each time it draws new values (a view that has stopped updating
reports its parts `stale`); a U-Board server answers it at `GET /api/share/boards/:id/state`.

### Triggers

The decisions a viewer makes, as pure functions for a host that draws a picture its own way: `firedBy(triggers, event,
states)` — the triggers an event fires, given the parts' states now; `clickableNow(triggers, states)` — the parts a click
does something on now, those a `click` trigger names whose `when` holds; `rowsClickableNow(triggers, states)` — the tables and lists a click on
a row of does something on now, and `actionsForRow(actions, on.row, row)` — what it does there, the row’s fields written in, or `undefined`
when the row lacks one; `stateChanges(before, now)` — the `leave` and
`enter` events between two draws; `linkFor(url, { node, state, board }, { origins })` — the address an `open-link` opens,
or `undefined` when it may not open; `dataLinkFor(value, origins)` — the same for an action marked `fromData`, whose `url` is a value the board read;
`triggersThatAct(triggers, origins)` — the triggers without those that only open a link the host does not allow, to give `clickableNow` and
`rowsClickableNow`; `elementListeners(triggers)` — by part, the element events triggers listen for;
`FiringLimit` — once a second per trigger; the viewer applies it to state changes and element events, not to `click`. In the picture a trigger names a part as `node` and a status as `state`.

### `HttpRef`

```ts
interface HttpRef {
  path: string;
  item?: { list: string; where: Record<string, string | number | boolean>; inside?: { list: string; where: Record<string, string | number | boolean> } };
  items?: { list: string; where: Record<string, string | number | boolean> };
  members?: { key: string; value?: string };
  valuePath?: string;
  observedAtPath?: string;
  unchangedSincePath?: string;
  timeZone?: string;
  maxAgeSeconds?: number;
  requestTime?: { delaySeconds?: number; stepSeconds?: number };
}
```

The reference a data read with a `path` becomes, and what the hosted HTTP connector reads — implement it in an adapter
that stands in for one. `path` is the read's request; `item` one element of the list (by `key`, or a `pivot`'s row),
`members` (`{ key, value? }`) the object's names and values as that list's elements, `items` the elements `where` keeps (a value, `{ "not": value }` or `{ "in": [values] }` for each field), `valuePath` a JSON Pointer to the value inside the item or the answer. `inside` goes one
level further in: the element of the list at `inside.list` (a JSON Pointer read from the item) whose fields equal
`inside.where` — an item of a list that sits inside an item, found by its fields rather than its place; `valuePath` then
reads inside it, and `observedAtPath` still reads inside the outer item. `observedAtPath`, `timeZone`, `maxAgeSeconds` and `requestTime` are the read's `time`, `zone`, `fresh` and `now`; `unchangedSincePath` is its field's `unchanged.since`.
`readHttpRef(body, ref, readAt, now?)` reads a parsed response with it the way the hosted connector does — the value, its
observed time and whether it is `lagging`, or why it failed (`address`, `format`); `resolvedReading(reading)` turns a
reading that found its value into the binding's result; `requestPath(ref, now)` is the request a reference makes at a
time; `isHttpRef(ref)` checks the shape; `parseSourceTime(raw, timeZone?)` reads one time.

#### `sourceErrorIn`

```ts
interface SourceErrorField { path: string; ok?: string[]; messagePath?: string }
function sourceErrorIn(body: unknown, field: SourceErrorField): string | undefined;
```

Some sources answer a key they do not accept, a query they reject or a spent quota with success (HTTP 200) and a status
of their own in the body. A data source's owner says where such a source writes its status, as a setting of the data
source: `path`, a JSON Pointer to the status; `ok`, the statuses that mean success — absent when the source writes a
status there only when it fails (`{ "path": "/code", "messagePath": "/message" }`), present when it always writes one
(`{ "path": "/response/header/resultCode", "ok": ["00"], "messagePath": "/response/header/resultMsg" }`); and
`messagePath`, a JSON Pointer to its words for the error. `sourceErrorIn` answers those words with the status, or the
status alone, or `undefined` when the answer reports no error. The hosted HTTP connector checks every answer of such a
data source this way and fails its reads with reason `source` and that `message`. `isSourceErrorField(field)` checks the
shape.

### Element frames

`elementDefinitionHash(definition)` is the hash a script element's frame address carries, `elementFrameLabel(hash)` the
label of an origin per definition, and `elementFrameHtml` · `elementFrameScripts` the document a server answers the
frame with.

### `lintViewDocument(picture, options?)`

```ts
interface ViewDocumentAdvice { path: string; message: string; count?: number }
function lintViewDocument(doc: ViewDocument, options?: { geometryLimit?: number }): ViewDocumentAdvice[];
```

Advice on a drawn board — none of it stops it being saved or drawn. On a canvas, first where parts would be drawn over
one another: two boxes that overlap — but not an item placed by its data's fields (`"at"`) over what is drawn under it, a plan or a map; two such
items on each other are said —, a text under a part, a link running through a text, two texts running into each
other (a text's box estimated as one line, 0.6 × its font size per character). At most 30 of these (`geometryLimit`;
`Infinity` lists them all), then one line counting the rest by kind, whose `count` says how many it stands for. Then
more than 30 script elements on one board (each runs in a frame of its own), and an element whose markup, script and CSS
together pass 32 KB. The paths are the picture's; an assistant reads them back to the board's parts by id.
