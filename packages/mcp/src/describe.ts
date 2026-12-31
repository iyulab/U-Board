import { getByPointer } from '@iyulab/u-board/domain';
import { boardSchema, partKind, PART_KINDS } from '@iyulab/u-board/domain';
import { boardRulebook } from '@iyulab/u-board/check';
import { getWidgetOptions } from '@iyulab/u-widgets/tools';
import { DESIGNS } from './designs.js';

/** The topics `describe` answers, each in one line — what an assistant reads first. */
export const TOPICS: Record<string, string> = {
  rules: 'How to write a board and change it with these tools: the workflow, JSON Patch, sources, then the board language. Read this first.',
  'kind:<name>': 'One kind of part in full — the options it takes, with their types and defaults — e.g. "kind:gauge"; several at once, by commas — "kind:stat,chart.bar".',
  'design:<name>': `A finished look to work from — palette, typefaces, drawn parts, a whole small board: ${Object.keys(DESIGNS).join(' · ')}. Read the rules, then the one nearest your subject.`,
  schema: 'The board JSON Schema; pass `pointer` for one part, e.g. "/$defs/query".',
};

/** How a board is addressed and changed — said in both workflows. What `completePatch` allows is said here. */
const JSON_PATCH = `## JSON Patch
- Everything is addressed by id: "/parts/pump", "/data/pumps/fields/flow", "/layout/place/pump" (a canvas), "/layout/items/-" (a grid).
- \`add\` sets an object member, existing or not, and appends to an array with "/-". \`remove\` needs the member to exist.
  "/data/pumps" or "/elements/tank" may be added to a new board as they are. Adding a whole section again ("/elements") takes out what it
  held: add one by one what comes later.
- A part is placed by the layout: add or remove it in "/parts" and where the layout places it, in one patch. Renaming a part is
  removing it and adding it under the new id, in both places — and in every "of" or "each" that names it.
- Escape "/" in a key as "~1" and "~" as "~0". A patch applies entirely or not at all; an error names the operation.`;

/** The step before the first patch: a look is chosen, not left to come out of the parts. */
const CHOOSE_A_LOOK = `Choose the look before you write: describe({ topic: "design:<name>" }) gives a finished one — a whole board with its typefaces, palette and drawn parts. Read the one nearest your subject:
${Object.entries(DESIGNS).map(([name, design]) => `   - ${name} — ${design.suits}`).join('\n')}
   Take its composition first — the one thing drawn very large, the panel over the full height, how much stands with no box round it — then its fonts, sizes and how its parts are drawn. The words, the data and any colour or place the request names are the request's; a list, a chart or a count it asks for goes into that composition, not into a card of its own.`;

/** The workflow for a whole workspace on a server: its boards, its data sources, the board's state and its picture. */
function workspaceWorkflow(offered: ReadonlySet<string>): string {
  const steps = [
    'list_boards → pick a board (rename_board renames it), or create_board({ name, kind, document? }).',
    'get_board({ board, pointer }) — read only the part you need ("/parts/pump", "/layout"); note its revision.',
    CHOOSE_A_LOOK,
    `Change it with patch_board({ board, revision, patch }) — a JSON Patch (RFC 6902). First a canvas with the look, the data and the one part that leads${offered.has('look') ? ', drawn at once (look: true) — a third of your turns go to pictures' : ''}; then the rest, two or three parts a patch with their elements and places, a patch no longer than about 6,000 characters.
   Each save is a new revision; a new board is revision 1, create_board with a document saves revision 2.
   Only a save changes the board: one written out in your answer is not on it.`,
    'Read the answer: the new revision and advice — act on it. A 412: someone saved since — get_board, patch again.',
    'validate({ document } | { board, patch }) checks without saving, exactly as saving does.',
    ...(offered.has('board_state') ? ['board_state({ board }) — what each part shows now (state, quality), no picture: the cheap check after a change to states or data.'] : []),
    ...(offered.has('look')
      ? ['After a change, send it with patch_board({ board, revision, patch, look: true }) — saved and drawn in one call: a picture as viewers see it, what went wrong while drawing, and the advice that still stands (a look() of its own is for a board as it is saved, and for focus: one part up close). Fix both, and any part it says is disconnected (board_state says why). Then judge the picture as a strict art director (rules, "The look") and fix its three weakest things — the board is done when its status says so and the picture is one you would sign.']
      : []),
  ];
  return `# Changing boards with these tools

## Workflow
${steps.map((step, i) => `${i + 1}. ${step}`).join('\n')}

${JSON_PATCH}

## Sources
- A data read's \`from\` is a source's id (list_sources gives them, with what each answers); its \`path\` is a request —
  sample_source({ source, path }) shows what it answers, value by value. A source that needs a key is made by a person in the console.
- A source with a \`descriptionDocument\` in list_sources publishes what it answers: describe_source({ source }) lists its paths a page at a time,
  describe_source({ source, entry }) gives one in full — its fields with their types, its key, what it relates to, the query options it accepts.
  Find the path and the fields there; sample_source then shows a real answer.
- No source has the values yet (a mock-up, a new screen): create_source({ name, answers: [{ path, answer }], sample: true }) makes one
  that answers what you store, by path — the board reads it with \`from\` + \`path\` as any source, and is moved to a live one by
  changing \`from\` alone. Say the board shows example data.`;
}

/** The workflow for one board kept in a file: no list of boards, no sources; a picture of it when the tools can draw one. */
function documentWorkflow(offered: ReadonlySet<string>): string {
  const sources = offered.has('list_sources');
  return `# Changing the board with these tools

This is one board, kept ${sources ? 'by its host — no U-Board server, so no list of boards; list_sources says what data it can read' : 'in a file — no U-Board server, so no list of boards and no data sources'}: the board is laid out and checked here${offered.has('look') ? ', and look draws it' : ', not drawn'}. Tools that need a server are not offered.

## Workflow
1. get_board({ pointer }) — read only the part you need ("/parts/pump", "/layout"); note its revision. A new board is empty: no parts, an empty layout.
2. ${CHOOSE_A_LOOK}
3. Change it with patch_board({ revision, patch }) — a JSON Patch (RFC 6902). First a canvas with the look, the data and the one part that leads${offered.has('look') ? ', drawn at once (look: true) — a third of your turns go to pictures' : ''}; then the rest, two or three parts a patch with their elements and places, a patch no longer than about 6,000 characters.
   Each save is a new revision. Only a save changes the board: one written out in your answer is not on it.
4. Read the answer: the new revision and advice — act on it. A 412: someone saved since — get_board, patch again.
5. validate({ document } | { patch }) checks without saving, exactly as saving does; validate({}) checks the board as it is saved.
${offered.has('look') ? '6. After a change, patch_board with look: true — saved and drawn in one call: a picture as viewers see it, what went wrong while drawing, and the advice that still stands: parts over one another, a part past the edge, a part that drew nothing. Fix what you see, then judge the picture as a strict art director (rules, "The look") and fix its three weakest things — a clean report is not yet a good board; look({ focus }) shows one part up close (a refused patch leaves the last revision, and draws nothing).' + (sources ? '' : ' Values are drawn only if the person gave the answers of the sources when starting; with none, a part made per item of a list draws no item.') + '\n' : ''}
${JSON_PATCH}

## Sources
${sources ? HELD_SOURCES : NO_SOURCES}`;
}

const HELD_SOURCES = `- list_sources first: a data read's \`from\` is the id of one of them, its \`path\` a request it answers. sample_source({ source, path }) shows
  what an answer holds — its lists, their fields, the values that tell items apart. Write the names it shows; do not guess them.
- Advice names what a board reads by that the data does not have now: a source, a path, a list, a field, an item. Fix the name — unless the
  board is written ahead of its data, which is allowed. Do not write values into the board: values live in a source, never in the board.`;

const NO_SOURCES = `- A data read's \`from\` names the source the board will read through once it is on a U-Board server, and its \`path\` is the request
  there. Nothing here knows that source, so nothing checks it and no value comes back: write the reads the board needs, with the fields
  you expect, and tell the person which source to connect and which paths to point it at.
- The person who wants to see the board with example values puts it on a U-Board server — a sample source makes the values there.
  Do not invent a source and do not write values into the board: values live in a source, never in the board.`;

/** The rules: how the tools change a board, then the board language itself — generated from its schema and kinds. */
function rules(offered: ReadonlySet<string>): string {
  return `${offered.has('list_boards') ? workspaceWorkflow(offered) : documentWorkflow(offered)}\n\n${boardRulebook()}`;
}

function schemaPart(pointer: string): unknown {
  const schema = boardSchema();
  try {
    return getByPointer(schema, pointer);
  } catch {
    const defs = Object.keys((schema as { $defs?: Record<string, unknown> }).$defs ?? {});
    throw new Error(`nothing at ${pointer} in the schema — leave pointer out for the whole schema; its parts are under /$defs: ${defs.map(name => `/$defs/${name}`).join(', ')}`);
  }
}

/** At most this many kinds in one `kind:` answer — the ones a board is about to use, not the catalog. */
export const MAX_KINDS_PER_DESCRIBE = 8;

/** `kind:<name>` in full; `kind:<a>,<b>,…` each of them — one read for the kinds a step will use. A name it does not
 *  know answers why in its place, so the others still arrive. */
function kindDetails(list: string): unknown {
  const names = [...new Set(list.split(',').map(t => t.trim()).filter(Boolean))];
  if (names.length <= 1) return kindDetail(names[0] ?? '');
  if (names.length > MAX_KINDS_PER_DESCRIBE) throw new Error(`${names.length} kinds in one read — ask for at most ${MAX_KINDS_PER_DESCRIBE}, the ones this step uses`);
  return Object.fromEntries(
    names.map(name => {
      try {
        return [name, kindDetail(name)];
      } catch (error) {
        return [name, { error: (error as Error).message }];
      }
    })
  );
}

/** A kind in full: what it shows, whether it reads data, the options the board reads itself, and the widget's own
 *  options with their types, defaults and choices. */
function kindDetail(name: string): unknown {
  const kind = partKind(name);
  if (!kind) throw new Error(`no kind "${name}" — the kinds are ${PART_KINDS.map(k => k.kind).join(', ')}`);
  // What the board language takes, not all the installed widget library does: a word it does not name yet would be refused.
  const widgetOptions = kind.widget === undefined ? [] : (getWidgetOptions(kind.widget) ?? []).filter(o => kind.options.includes(o.key)).map(o => {
    const choices = kind.choices?.[o.key];
    const dropped = o.enum?.filter(word => choices && !choices.includes(word)) ?? [];
    return dropped.length === 0 ? o : {
      ...o, enum: [...choices!], type: choices!.map(word => JSON.stringify(word)).join(' | '),
      // In a list of what the words draw, the item that names a dropped one: ", segments (a bar cut into twenty)".
      desc: dropped.reduce((desc, word) => desc?.replace(new RegExp(`, [\\w ]*\\b${word}\\b(?: \\([^)]*\\))?`), ''), o.desc),
    };
  });
  return {
    kind: kind.kind,
    shows: kind.shows,
    reads: kind.of,
    ...(kind.own.length > 0 && { own: kind.own }),
    ...(widgetOptions.length > 0 && {
      options: Object.fromEntries(
        widgetOptions.map(({ key, type, default: fallback, desc, enum: choices }) => [
          key,
          { type, ...(desc && { says: desc }), ...(fallback !== undefined && { default: fallback }), ...(choices && { choices }) },
        ])
      ),
    }),
  };
}

/** A finished look: when it suits, its moves, and the whole board drawn in it. */
function designNamed(name: string): unknown {
  const design = Object.hasOwn(DESIGNS, name) ? DESIGNS[name]! : undefined;
  if (!design) throw new Error(`no design "${name}" — the designs are ${Object.keys(DESIGNS).join(', ')}`);
  return {
    design: name, ...design,
    use: 'Its fonts, palette, sizes and the drawing of its parts are to be taken and reworked. Its subject, words, data and arrangement are its own: yours come from the request, and a colour or a look the request names wins.',
  };
}

/** `offered`: the names of the tools the assistant has — the rules name only those. */
export function describeTopic(topic: string | undefined, pointer: string | undefined, offered: ReadonlySet<string>): unknown {
  if (!topic) return { topics: TOPICS, start: 'describe({ topic: "rules" })' };
  if (topic === 'rules') return rules(offered);
  if (topic === 'schema') return pointer ? schemaPart(pointer) : boardSchema();
  if (topic.startsWith('kind:')) return kindDetails(topic.slice('kind:'.length));
  if (topic.startsWith('design:')) return designNamed(topic.slice('design:'.length).trim());
  throw new Error(`no topic "${topic}" — one of ${Object.keys(TOPICS).join(', ')}`);
}
