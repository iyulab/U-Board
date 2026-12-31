// The JSON Schema of a board, generated from the same lists the validator reads —
// the kinds, the tones, the emphases, the frames — so a reader that has only the schema (a model writing a board,
// another language's validator) is told the same words.
//
// The schema says a board's shape. What it cannot say — that an `of` names a declared data read, that every part is
// placed, that a state's words are statuses — `validateBoard` checks, and says where and how to write it instead.

import { PART_KINDS } from './kinds.js';
import { PALETTE_KEYS } from '../tones.js';
import { EMPHASES, FRAMES, NUMERAL_FACES, NUMERAL_SCALES, TONES } from './types.js';

type Schema = Record<string, unknown>;

const ref = (name: string): Schema => ({ $ref: `#/$defs/${name}` });
const map = (of: Schema, description?: string): Schema => ({ type: 'object', additionalProperties: of, ...(description ? { description } : {}) });
/** What a `where` can say of a field beside a value: it is not that value, or it is one of these. */
const whereOperators: Schema[] = [
  { type: 'object', required: ['not'], additionalProperties: false, properties: { not: { type: ['string', 'number', 'boolean'] } } },
  { type: 'object', required: ['in'], additionalProperties: false, properties: { in: { type: 'array', minItems: 1, items: { type: ['string', 'number', 'boolean'] } } } },
];
const point: Schema = { type: 'array', prefixItems: [{ type: 'number' }, { type: 'number' }], items: false, minItems: 2 };
const size: Schema = { type: 'array', prefixItems: [{ type: 'number', exclusiveMinimum: 0 }, { type: 'number', exclusiveMinimum: 0 }], items: false, minItems: 2 };

/** The JSON Schema (draft 2020-12) of a board. */
export function boardSchema(): Schema {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'U-Board board',
    description:
      'A board: where its values come from and what they mean (data), what it shows (parts) and where (layout), its statuses and its look. ' +
      'Everything a person picks is addressed by id within its own map; coordinates appear only in a canvas layout.',
    type: 'object',
    required: ['parts', 'layout'],
    additionalProperties: false,
    properties: {
      board: {
        description: 'Its title, theme (light or dark), accent colour, skin and web fonts — the look, once.',
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string' },
          theme: { enum: ['light', 'dark'] },
          accent: { type: 'string', description: "The board's accent colour: the accent tone, a header's banner." },
          skin: ref('skin'),
          fonts: {
            type: 'array',
            maxItems: 8,
            description: "Web fonts the board loads once; name a family in a skin font stack or an element's CSS.",
            items: {
              type: 'object',
              required: ['family', 'src'],
              additionalProperties: false,
              properties: {
                family: { type: 'string', description: 'The name the font is called by — one family, no commas or quotes.' },
                src: { type: 'string', description: 'An https:// address or an inline data:font/… URL.' },
                weight: { type: 'integer', minimum: 100, maximum: 900 },
                style: { enum: ['normal', 'italic'] },
              },
            },
          },
        },
      },
      statuses: map(ref('status'), "The board's own statuses by name: each a tone, its words and optionally a glyph and an emphasis."),
      symbols: map({ type: 'object', additionalProperties: false, properties: { viewBox: { type: 'string' }, path: { type: 'string' } } }, 'Small drawings a marker shows, by name: an SVG path and its view box.'),
      elements: map(ref('element'), 'The board’s own drawings: markup with declared holes, shown by a part "as": "element".'),
      variables: map({
        type: 'object',
        additionalProperties: false,
        properties: {
          label: { type: 'string' },
          kind: { enum: ['text', 'number', 'date', 'datetime'], description: 'For a value no list names — a word, a number, a day, a moment: its shape. Instead of options; needs a default; read in a where or a text only.' },
          options: { anyOf: [{ type: 'array', items: { type: 'string' }, minItems: 1 }, { type: 'object', required: ['from', 'key'], additionalProperties: false, properties: { from: { type: 'string' }, key: { type: 'string' } } }], description: 'The values it can take: listed, or the keys of the items a data reads.' },
          default: { type: 'string', description: 'A listed option, or "first"; for a kind, a value of that kind.' },
        },
      }, "Values the board takes from outside, by name — read in the where of a data ({ \"variable\": name }), an of (pumps[$name]), a text ({{$name}}) and the path of a data (only a variable whose options are listed)."),
      data: map(ref('query'), 'Where values come from, read once for every part that shows them.'),
      presets: map(ref('part'), 'Settings a part takes with "use"; its own settings win.'),
      parts: map(ref('part'), 'What the board shows, by id — never where.'),
      layout: { ...ref('layout'), description: 'Where the parts go: a canvas (placed by coordinates) or a grid (in order, by span).' },
      triggers: { type: 'array', items: ref('trigger'), description: 'What the board does when something happens on it: on an event, when a part is in a status, do actions — show, move and tell only.' },
    },
    $defs: {
      tone: { enum: [...TONES], description: 'The tone a status is drawn in.' },
      emphasis: { enum: [...EMPHASES], description: 'A second channel besides colour.' },
      status: {
        type: 'object',
        required: ['tone'],
        additionalProperties: false,
        properties: { tone: ref('tone'), label: { type: 'string' }, glyph: { type: 'string' }, emphasis: ref('emphasis') },
      },
      mapping: {
        description: 'A map of raw values to words ("*" for anything else), or bands: the word below the first number, then each number and the word from it up.',
        oneOf: [
          { type: 'object', additionalProperties: { type: 'string', minLength: 1 }, minProperties: 1 },
          { type: 'array', minItems: 3, items: { type: ['string', 'number'] } },
        ],
      },
      field: {
        type: 'object',
        additionalProperties: false,
        properties: {
          at: { type: 'string', pattern: '^(/.*)?$', description: 'Where the value lives in an item, when it is not /<field name> — "" when an adapter’s item is the value.' },
          label: { type: 'string' },
          unit: { type: 'string' },
          digits: { type: 'integer', minimum: 0 },
          format: { type: 'string', description: 'A value format: "number:1", "percent", "time" …' },
          names: ref('mapping'),
          state: {
            description: 'How the value is doing, as a status: "raw" when the value is one, else a mapping — or, for a time, { "relative": bands } over the seconds from now to it (negative once it has passed).',
            oneOf: [
              { const: 'raw' },
              ref('mapping'),
              {
                type: 'object',
                required: ['relative'],
                additionalProperties: false,
                properties: { relative: { type: 'array', minItems: 3, items: { type: ['string', 'number'] }, description: 'Bands over the seconds from now to the value: the status below the first number, then each number and the status from it up — ["past", -2700, "now", 1, "next", 2700, "later"].' } },
              },
            ],
          },
          derive: {
            type: 'object',
            required: ['op'],
            additionalProperties: false,
            properties: {
              op: { enum: ['count', 'sum', 'min', 'max', 'avg'] },
              field: { type: 'string', description: 'The item field the number is taken from — not for count.' },
              where: { type: 'object', additionalProperties: { anyOf: [{ type: ['string', 'number', 'boolean'] }, ...whereOperators] }, description: 'Only the items whose fields are what these say — a value (equal), { "not": value } or { "in": [values] }.' },
            },
            description: 'A field computed from the items of the list, not sent by the source: count, or the sum, min, max or avg of one field, over the items equal to where. Shown by a part that reads the list.',
          },
          unchanged: {
            type: 'object',
            required: ['limit'],
            additionalProperties: false,
            properties: {
              since: { type: 'string', minLength: 1, description: 'The field of the item holding when the value last changed, as the source says it. Left out: as the server or the adapter that reads it has seen.' },
              limit: { type: 'number', exclusiveMinimum: 0, description: 'Seconds it may stay the same.' },
            },
            description: 'For a value that keeps moving while its source works: longer than limit without a change, it is marked as stopped.',
          },
          items: map(ref('field'), 'For a field holding a list of objects: what each field of its items means (at is relative to the item). An element’s list prop bound to it reads {{name}} in words, {{name$tone}} in tone.'),
          key: { type: 'string', minLength: 1, description: 'For a field with items: the field of those items that names each one, so a part made per item of the list is named by it and keeps its item when the source sends the list in another order. Absent: an item is named by its place in the list.' },
        },
      },
      query: {
        type: 'object',
        required: ['from'],
        oneOf: [
          { required: ['path'] },
          { required: ['ref'], not: { anyOf: ['list', 'key', 'members', 'where', 'time', 'answerTime', 'fresh', 'now', 'zone', 'pivot'].map(k => ({ required: [k] })) } },
        ],
        additionalProperties: false,
        properties: {
          from: { type: 'string', minLength: 1, description: 'The connector, or the adapter.' },
          path: { type: 'string', pattern: '^/', description: 'The request — {{now:yyyyMMdd}}-style places take the request time.' },
          ref: { description: 'What an adapter that is no HTTP connector reads: one item, its fields under fields (at "" for the item itself).' },
          list: { type: 'string', description: 'A JSON Pointer to the list of items in the answer.' },
          key: { type: 'string', description: 'The field that names each item: parts address one as <data>[<key>].' },
          members: {
            anyOf: [{ const: true }, { type: 'object', required: ['value'], additionalProperties: false, properties: { value: { type: 'string', minLength: 1 } } }],
            description: 'true: list is an object keyed by names ({ "a": {…} }) — one item per member, its name in key. Plain values: { "value": "<their field>" }.',
          },
          where: map({ anyOf: [{ type: ['string', 'number', 'boolean'] }, { type: 'object', required: ['variable'], additionalProperties: false, properties: { variable: { type: 'string' } } }, ...whereOperators] }, 'Only the items whose fields are what these say — a value (equal), { "not": value } or { "in": [values] }; or a variable of the board: { "variable": "line" }.'),
          time: { type: 'string', description: 'The field of each item holding when the source observed it.' },
          pivot: {
            type: 'object',
            required: ['key', 'value'],
            additionalProperties: false,
            description: 'A list of one row per name, as one item: a row’s key field names a field, its value field holds it.',
            properties: { key: { type: 'string' }, value: { type: 'string' } },
          },
          answerTime: { type: 'string', pattern: '^/', description: 'A JSON Pointer to when the whole answer was observed ("/updatedAt"), beside a list; without one, time names the field.' },
          fresh: { type: 'number', exclusiveMinimum: 0, description: 'Seconds a value stays current.' },
          now: {
            description: 'For a source asked for a given time: seconds until it has it, and between new data.',
            type: 'object',
            additionalProperties: false,
            properties: { delay: { type: 'number', minimum: 0 }, step: { type: 'number', exclusiveMinimum: 0 } },
          },
          zone: { type: 'string', description: 'The IANA time zone the source writes times in.' },
          fields: map(ref('field'), 'What each field means.'),
        },
      },
      part: {
        type: 'object',
        description: 'What is shown, of which data, with which fields. Options a kind takes sit beside these.',
        properties: {
          as: { enum: PART_KINDS.map(k => k.kind), description: 'The kind: ' + PART_KINDS.map(k => `${k.kind} — ${k.shows}`).join('; ') },
          use: { type: 'string', description: 'A preset whose settings this part takes.' },
          of: { type: 'string', pattern: '^[\\w-]+(\\[[^\\]]+\\](\\.[\\w-]+)?)?$', description: '<data> for the whole, <data>[<key>] for one item, <data>[<key>].<field> for a list in it.' },
          each: { type: 'string', description: 'A data list: one part per item, ids <part>/<key>. Inside a group made per item: a pointer ("/assets") — one part per item of the list in the group’s item, ids <part>/<place in the list>.' },
          title: { type: 'string', description: '{{field}} reads a field of what the part shows, {{key}} its item.' },
          subtitle: { type: 'string', description: 'A second line under the title, of a part a widget draws; {{field}} as in the title.' },
          show: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] },
          highlight: { type: 'string', description: 'A boolean field of the item the part reads: while it is true, a ring marks this one out from the others, apart from its status.' },
          dim: { type: 'string', description: 'A boolean field of the item the part reads: while it is true, this one is drawn faded — the others stand out, apart from its status.' },
          empty: { oneOf: [{ const: false }, { const: true }, { type: 'string', minLength: 1 }], description: 'While the list the part reads has no items — false: the part is left out; words (a chart, table, list, bar-list or status-grid): they stand in its place, true for the usual ones. A list that could not be read is not empty — the part stays, marked.' },
          size,
          parts: map(ref('part')),
          place: map(ref('place')),
          shapes: map(ref('shape')),
          links: map(ref('groupLink')),
          element: { type: 'string' },
          props: { type: 'object' },
          bind: map({ type: 'string', pattern: '^[\\w-]+(\\.(status|tone))?$' }),
        },
        not: { required: ['of', 'each'] },
        // A group draws its parts on a canvas of its own: «not a group, or a group with its size, parts and places».
        anyOf: [{ not: { properties: { as: { const: 'group' } }, required: ['as'] } }, { required: ['parts', 'place'] }],
      },
      place: {
        description: '[x, y] or [x, y, width, height] on the canvas.',
        type: 'array',
        items: { type: 'number' },
        oneOf: [{ minItems: 2, maxItems: 2 }, { minItems: 4, maxItems: 4 }],
      },
      shape: {
        type: 'object',
        additionalProperties: false,
        properties: {
          box: { type: 'array', items: { type: 'number' }, minItems: 4, maxItems: 4 },
          label: { type: 'string' },
          text: { type: 'string' },
          at: point,
          size: { type: 'number', exclusiveMinimum: 0 },
          line: { type: 'array', items: point, minItems: 2 },
          path: { type: 'string', pattern: '^[MLCQZ0-9.,\\s-]+$', description: 'Absolute M · L · C · Q · Z only.' },
          tone: ref('tone'),
          width: { type: 'number', exclusiveMinimum: 0 },
          dash: { type: 'boolean' },
          flow: { type: ['boolean', 'string'], description: 'A line or a path: dots travel along it, in the order of its points — true always, or the name of a field of the item it reads, while it is true.' },
          of: { type: 'string', description: 'A box, a line or a path: the data item it reads — for show.' },
          show: { type: 'string', description: 'The field whose state colours its outline, and fills it with fill.' },
          fill: { enum: ['tone', 'hatch'], description: 'A box or a path that shows a state: filled in its tone, or hatched in it (a second channel that reads without colour).' },
        },
        oneOf: [{ required: ['box'] }, { required: ['text', 'at'] }, { required: ['line'] }, { required: ['path'] }],
      },
      groupLink: {
        type: 'object',
        required: ['from', 'to'],
        additionalProperties: false,
        properties: {
          from: { type: 'string', description: 'The part it starts at.' },
          to: { type: 'string', description: 'The part it ends at.' },
          of: { type: 'string', description: 'The data item it reads — for show, weight and {{field}} in its label.' },
          show: { type: 'string', description: 'The field whose state colours it, and dashes or thickens it by the status’s emphasis.' },
          label: { type: 'string', description: 'Its words: fixed, or {{field}} of what it reads.' },
          tone: { enum: [...TONES], description: 'Its colour when it shows no state.' },
          route: { enum: ['straight', 'orthogonal', 'curved'], description: 'How it runs: straight, with one turn (orthogonal) or bowed (curved).' },
          width: { type: 'number', exclusiveMinimum: 0, description: 'Its thickness.' },
          weight: {
            type: 'object',
            description: 'Its width from a field of the item it reads: bands [width, number, width, …] or a map { "<raw>": width, "*": width }.',
            required: ['field'],
            additionalProperties: false,
            oneOf: [{ required: ['bands'] }, { required: ['map'] }],
            properties: {
              field: { type: 'string' },
              bands: { type: 'array', items: { type: 'number' }, minItems: 3 },
              map: { type: 'object', additionalProperties: { type: 'number', exclusiveMinimum: 0 } },
            },
          },
          dash: { type: 'boolean', description: 'Dashed always.' },
          flow: { type: ['boolean', 'string'], description: 'Dots travel along it toward its end: true, or the name of a field — while it is true.' },
          arrow: {
            description: 'Its arrowheads: "end" (toward to), "start" (toward from) or "both" — or by a field of the item it reads: a map { "<raw>": "end", "*": "none" } or bands of a number ["start", 0, "end"].',
            oneOf: [
              { enum: ['end', 'start', 'both'] },
              {
                type: 'object',
                required: ['field'],
                additionalProperties: false,
                oneOf: [{ required: ['bands'] }, { required: ['map'] }],
                properties: {
                  field: { type: 'string' },
                  map: { type: 'object', additionalProperties: { enum: ['end', 'start', 'both', 'none'] } },
                  bands: { type: 'array', items: { oneOf: [{ type: 'number' }, { enum: ['end', 'start', 'both', 'none'] }] }, minItems: 3 },
                },
              },
            ],
          },
        },
      },
      // The items of an "each" part placed by their own fields rather than one by one.
      placeByFields: {
        type: 'object',
        required: ['at'],
        additionalProperties: false,
        description: 'Items placed by their own fields: "at" names the fields holding x and y; "frame" is the values at the canvas’s left, top, right and bottom edges (the canvas’s own coordinates when left out); "size" the box, centred on that point unless "anchor" says another. An item with no number there, or outside the frame, is not drawn.',
        properties: {
          at: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 2, description: '[the field holding x, the field holding y].' },
          frame: { type: 'array', items: { type: 'number' }, minItems: 4, maxItems: 4, description: '[left, top, right, bottom] — the values at the canvas’s edges; [-180, 90, 180, -90] for longitude and latitude over a picture of the whole world.' },
          matrix: { type: 'array', items: { type: 'number' }, minItems: 6, maxItems: 6, description: 'Instead of frame, for coordinates turned or slanted on the canvas (a plan turned on the page, isometric): [a, b, c, d, e, f] puts an item at (x, y) at (a·x + c·y + e, b·x + d·y + f).' },
          size: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 2, maxItems: 2, description: '[width, height] of each item’s box.' },
          anchor: { enum: ['center', 'left', 'right', 'top', 'bottom'], description: 'The point of the box that is the position: its middle (default), or the middle of its left, right, top or bottom edge.' },
        },
      },
      // The items of an "each" part placed by a rule: flowing in columns, or grouped by a field into boxes.
      placeByRule: {
        type: 'object',
        required: ['flow'],
        additionalProperties: false,
        dependentRequired: { by: ['boxes'], boxes: ['by'] },
        description: 'Items placed by a rule: "flow" lays them out in columns from "at", each in a "cell", "gap" apart; with "by" (a field of the items) they are grouped by its value, each group in a labelled box, the items flowing inside it, and the boxes themselves flowing in "boxes.columns" columns.',
        properties: {
          flow: {
            type: 'object',
            required: ['cell', 'columns'],
            additionalProperties: false,
            properties: {
              at: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: '[x, y] of the first item (or, with "by", unused: the boxes say where).' },
              cell: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 2, maxItems: 2, description: '[width, height] of each item.' },
              gap: { type: 'array', items: { type: 'number', minimum: 0 }, minItems: 2, maxItems: 2, description: '[across, down] between items.' },
              columns: { type: 'integer', minimum: 1, description: 'Items per row.' },
              pad: { type: 'array', items: { type: 'number', minimum: 0 }, minItems: 2, maxItems: 2, description: 'Inside a box: [room at the sides and bottom, room at the top for its label].' },
            },
          },
          by: { type: 'string', description: 'A field of the items: they are grouped by its value, each group in a box.' },
          boxes: {
            type: 'object',
            required: ['columns'],
            additionalProperties: false,
            properties: {
              at: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: '[x, y] of the first box.' },
              cell: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 2, maxItems: 2, description: '[width, height] of every box (default: the biggest group’s).' },
              gap: { type: 'array', items: { type: 'number', minimum: 0 }, minItems: 2, maxItems: 2, description: '[across, down] between boxes.' },
              columns: { type: 'integer', minimum: 1, description: 'Boxes per row.' },
              label: { type: 'string', description: 'The box’s title; {{key}} is the value its items are grouped by (default "{{key}}").' },
            },
          },
        },
      },
      // A link on a board's own canvas shows or weighs a field only "of" something; inside a group (above) it may read
      // the group's data instead.
      link: { $ref: '#/$defs/groupLink', dependentRequired: { show: ['of'], weight: ['of'] } },
      canvas: {
        type: 'object',
        required: ['size', 'place'],
        properties: {
          size,
          background: { type: 'string' },
          place: map({ oneOf: [ref('place'), map(ref('place')), ref('placeByFields'), ref('placeByRule')] }, 'Where each part is; an "each" part places its items inside its own entry, by their fields ({ "at": ["lon", "lat"], "frame": [...] }), or by a rule ({ "flow": { "cell": [w, h], "columns": n } }, with "by" and "boxes" to group them).'),
          shapes: map(ref('shape')),
          links: map(ref('link')),
        },
      },
      gridItem: {
        oneOf: [
          { type: 'string', description: 'A part.' },
          { type: 'array', prefixItems: [{ type: 'string' }, ref('span')], items: false, minItems: 2, description: '[part, span].' },
          {
            type: 'object',
            additionalProperties: false,
            properties: {
              id: { type: 'string' },
              span: ref('span'),
              height: { type: 'number', exclusiveMinimum: 0 },
              grow: { type: 'boolean', description: 'true: its row takes the height the board leaves free, shared among the rows that grow.' },
              canvas: { type: 'object', $ref: '#/$defs/canvas', unevaluatedProperties: false },
              scroll: { enum: ['y', 'x'], description: 'With a canvas and a height: the canvas is as wide as the cell and scrolled down ("y"), or as tall and scrolled across ("x"), instead of fitted whole.' },
              fixed: { type: 'number', exclusiveMinimum: 0, description: 'With scroll: the top (with "x", the left) of the canvas that stays while the rest moves, in its units — a heading, a time scale.' },
              grid: { type: 'array', items: ref('gridItem'), description: 'A grid in the cell: its items span its twelve columns and stack.' },
            },
            oneOf: [{ required: ['id'] }, { required: ['canvas'] }, { required: ['grid'] }],
          },
        ],
      },
      span: { type: 'integer', minimum: 1, maximum: 12, description: 'Of the twelve columns.' },
      layout: {
        oneOf: [
          {
            type: 'object',
            allOf: [ref('canvas')],
            properties: { kind: { const: 'canvas' } },
            required: ['kind'],
            unevaluatedProperties: false,
          },
          {
            type: 'object',
            required: ['kind', 'items'],
            additionalProperties: false,
            properties: { kind: { const: 'grid' }, items: { type: 'array', items: ref('gridItem') } },
          },
        ],
      },
      skin: {
        type: 'object',
        additionalProperties: false,
        properties: {
          font: { type: 'string' },
          display: { type: 'string' },
          mono: { type: 'string' },
          palette: {
            type: 'object',
            additionalProperties: false,
            properties: Object.fromEntries(PALETTE_KEYS.map(k => [k, { type: 'string' }])),
          },
          frame: { enum: [...FRAMES] },
          radius: { type: 'number', minimum: 0 },
          shadow: { enum: ['none', 'soft', 'hard'] },
          titles: { enum: ['plain', 'band', 'tab'] },
          density: { enum: ['regular', 'compact'] },
          looks: map({ type: 'string' }, 'Names for class words the templates use more than once: "label": "font-mono text-xs text-muted".'),
          numerals: {
            type: 'object',
            additionalProperties: false,
            properties: { scale: { enum: Object.keys(NUMERAL_SCALES) }, weight: { type: 'integer', minimum: 100, maximum: 900 }, face: { enum: Object.keys(NUMERAL_FACES) } },
          },
        },
      },
      trigger: {
        type: 'object',
        required: ['on', 'do'],
        additionalProperties: false,
        properties: {
          on: {
            description: 'A part clicked, an event an element raises, a part entering or leaving a status (of `field`, or its own state), the board opened.',
            oneOf: [
              { type: 'object', additionalProperties: false, required: ['event', 'part'], properties: { event: { const: 'click' }, part: { type: 'string' } } },
              { type: 'object', additionalProperties: false, required: ['event', 'part', 'name'], properties: { event: { const: 'element' }, part: { type: 'string' }, name: { type: 'string' } } },
              { type: 'object', additionalProperties: false, required: ['event', 'part', 'status'], properties: { event: { enum: ['enter', 'leave'] }, part: { type: 'string' }, field: { type: 'string' }, status: { type: 'string' } } },
              { type: 'object', additionalProperties: false, required: ['event'], properties: { event: { const: 'open' } } },
            ],
          },
          when: {
            type: 'object',
            additionalProperties: false,
            required: ['part', 'status'],
            description: 'Only while the part is in one of these statuses.',
            properties: { part: { type: 'string' }, field: { type: 'string' }, status: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' }, minItems: 1 }] } },
          },
          do: {
            type: 'array',
            minItems: 1,
            items: {
              oneOf: [
                { type: 'object', additionalProperties: false, required: ['action', 'url'], properties: { action: { const: 'open-link' }, url: { type: 'string', description: 'https://… or a path here; {{part}}, {{status}} and {{board}} are filled in, and {{key}} · {{field}} of the item in the path, query or fragment. On a click, {{field}} alone: the address the item holds, opened at a site the host allows.' } } },
                { type: 'object', additionalProperties: false, required: ['action', 'part'], properties: { action: { const: 'focus' }, part: { type: 'string' } } },
                { type: 'object', additionalProperties: false, required: ['action', 'name'], properties: { action: { const: 'emit' }, name: { type: 'string' } } },
                { type: 'object', additionalProperties: false, required: ['action', 'board'], properties: { action: { const: 'go-to-board' }, board: { type: 'string' }, variables: { type: 'object', additionalProperties: { type: 'string' }, description: 'Values for the variables of the board gone to, by name: written out, {{$name}} for one of this board’s, or {{key}} · {{field}} of the item the event is about, or {{event.value}}.' } } },
                { type: 'object', additionalProperties: false, required: ['action', 'variable', 'value'], properties: { action: { const: 'set-variable' }, variable: { type: 'string' }, value: { type: 'string', description: 'What the variable becomes: written out, {{key}} · {{field}} of the item clicked, or on an element event {{event.value}}: the data-ub-value of the region pressed.' } } },
              ],
            },
          },
        },
      },
      element: {
        type: 'object',
        oneOf: [{ required: ['template'] }, { required: ['script'] }],
        additionalProperties: false,
        properties: {
          template: { type: 'string', description: 'Markup with {{prop}} holes — names only; compute with CSS calc(). Styled by Tailwind class words in the skin’s colours; tone is the status’s.' },
          style: { type: 'string', description: 'CSS for its own markup only.' },
          script: { type: 'string', description: 'Code run in a sandboxed frame with no network; its props arrive through ub.onProps, and ub.emit(name, value) hands the host a small JSON value.' },
          resources: { type: 'array', items: { type: 'string', pattern: '^https://[^/\\s]+$' }, description: 'The https:// origins a script loads from.' },
          props: map({ enum: ['number', 'string', 'boolean', 'list', 'object'] }),
        },
      },
    },
  };
}
