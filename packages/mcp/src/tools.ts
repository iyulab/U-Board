import { z } from 'zod';
import { applyJsonPatch, getByPointer, JsonPatchError } from '@iyulab/u-board/domain';
import { baseIssues, forBoard, readWithBase } from './base.js';
import { completePatch, overwritten } from './patch-completion.js';
import { lintViewDocument, placedAt, type ViewDocument } from '@iyulab/u-board/picture';
import { withBase, type Board } from '@iyulab/u-board/domain';
import { checkBoard, sourceAdvice, type BoardFinding } from '@iyulab/u-board/check';
import { classAdvice } from '@iyulab/u-board/classes';
import { UBoardApiError, type ResolveRef, type Saved, type SavedBoard } from './client.js';
import { dataAdvice, type Answered } from './sources.js';
import { isWorkspaceStore, sourcesOf, type BoardStore, type WorkspaceStore } from './store.js';
import { describeTopic, TOPICS } from './describe.js';
import { shapeOf } from './shape.js';
import { emptyProblems, placementProblems } from './placement.js';
import { BundleError, fromBundle, toBundle, whereIs, withEdits, BOARD_FILE } from './bundle.js';
import { boardChanges, type BoardChange, type BoardRevision } from './history.js';
import type { Looker } from './look.js';
import { LEFT_OUT_NOTE, withFiles, withoutFiles } from './embedded.js';

/** How many new pieces of advice of a sort — on the layout, on the data — a change is answered with, one by one. */
const ADVICE_LIMIT = 30;

/** What a tool answers: compact JSON text, and for `look` a picture with it — the shape an MCP tool result takes. */
export type ToolResult = { content: Array<{ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }>; isError?: boolean };

/** Every answer is compact JSON (or the rules' text) — whitespace costs the assistant tokens and says nothing. */
function ok(value: unknown): ToolResult {
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }] };
}

/** A failure the assistant can act on: what the server said, and what to do next where there is something to say. */
function failed(error: unknown): ToolResult {
  if (error instanceof UBoardApiError) {
    const hint =
      error.body.hint !== undefined ? error.body.hint :
      error.status === 412 ? 'The board was saved since that revision — get_board again and redo the change.' :
      error.status === 401 ? 'The API token is not valid — ask for a new one (console → workspace settings → API 토큰).' :
      error.status === 403 && error.body.code === 'READ_ONLY_TOKEN' ? 'This token may only read — ask for a write token.' :
      error.status === 403 && error.body.code === 'CREDENTIALS_IN_CONSOLE' ? 'Credentials are entered by a person in the console, never here.' :
      error.body.code === 'NO_DESCRIPTION_DOCUMENT' ? 'This source names no description document, so it has no catalog. Its owner can name one in the console; until then its own description (list_sources) and sample_source say what it answers.' :
      error.body.code === 'DESCRIPTION_UNREADABLE' ? 'The source did not give its description document — the message says why. Its owner fixes the document’s path or the source’s credential in the console.' :
      error.status === 404 && error.body.message === undefined ? 'Nothing in this workspace has that id — list_boards and list_sources give the ids.' :
      error.body.code === 'INVALID_DOCUMENT' ? 'Fix each issue at its path; describe("rules") says what goes there, describe("kind:<name>") what a kind takes.' :
      undefined;
    return { content: [{ type: 'text', text: JSON.stringify({ status: error.status, ...withoutFiles(error.body).value, ...(hint && { hint }) }) }], isError: true };
  }
  if (error instanceof BundleError) return { content: [{ type: 'text', text: JSON.stringify({ code: 'INVALID_BUNDLE', message: error.message, hint: 'get_bundle lists the files; board.json marks each moved file with { "$file": path }.' }) }], isError: true };
  if (error instanceof JsonPatchError) return { content: [{ type: 'text', text: JSON.stringify({ code: 'INVALID_PATCH', operation: error.index, message: error.message, hint: 'Nothing was saved. Call patch_board again with the whole patch corrected — a patch written into your answer changes nothing.' }) }], isError: true };
  return { content: [{ type: 'text', text: JSON.stringify({ error: error instanceof Error ? error.message : String(error) }) }], isError: true };
}

/** What is left after a look, in one line — first in the answer, so a writer that skims to the picture still reads that
 *  the board is not done while problems or advice stand. A part seen up close says so for the part only. */
function lookStatus(problems: number, advice: number, focus: string | undefined, disconnected = 0, unchecked = 0, pageErrors = 0, design = 0): string {
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  // A part whose read answers nothing draws its own «no value» notice — a board with one is not done, however clean the layout.
  const left = [
    problems > 0 && count(problems, 'problem', 'problems'),
    advice > 0 && count(advice, 'piece of advice', 'pieces of advice'),
    disconnected > 0 && `${count(disconnected, 'disconnected part', 'disconnected parts')} (board_state says which, and why)`,
    // The page threw while it drew the board (`console` in the report says what): a part may be blank with nothing else to say why.
    pageErrors > 0 && `${count(pageErrors, 'page error', 'page errors')} logged while drawing (console says what)`,
  ].filter(Boolean).join(' and ');
  // Parts drawn as points in a crowded view are not page content: what was read says nothing of them, and the line must not.
  const blind = unchecked > 0 ? `${count(unchecked, 'part is', 'parts are')} drawn as points and not checked — what is wrong with ${unchecked === 1 ? 'it' : 'them'} and how current ${unchecked === 1 ? 'its value is' : 'their values are'} is not in this report; board_state says the values` : '';
  if (left) return `not done — ${left} to fix${focus ? ' on this part' : ''}${blind ? ` — and ${blind}` : ''}`;
  if (blind) return `nothing found in what could be read — but ${blind}`;
  // Many notes are an unfinished board; one or two may be the author's choice.
  if (design > 2 && !focus) return `not done — nothing is broken, but the picture is not well made yet: ${design} design notes to answer (design), and what you see yourself`;
  if (design > 0) return `nothing is broken — ${count(design, 'design note', 'design notes')} left to answer or to decide against (design), and what you see yourself`;
  return focus ? 'nothing to fix on this part — look at the whole board before finishing' : 'done — nothing to fix';
}

/** Whether a finding is about the part at `focus` ("/parts/pump"): at it or inside it, or naming it. */
function concerns(finding: { path?: string; message: string }, focus: string): boolean {
  return finding.path === focus || !!finding.path?.startsWith(`${focus}/`) || finding.message.includes(`(${focus})`);
}

/** Where the board writes the shape or the link the view document calls `id` (`shape.<id>`, `link.<id>`): in the layout, in the group whose
 *  own it is, or — the box a rule draws around its items — at the part's place. */
function drawingAt(board: Board, id: string): string | undefined {
  const [, holder, kind, name] = /^(?:([^/]+)\/(?:.*\/)?)?(shape|link)\.([^/]+)$/.exec(id) ?? [];
  if (kind === undefined || name === undefined) return undefined;
  const home = holder === undefined ? '/layout' : `/parts/${pointerKey(holder)}`;
  const own = (pointer: string) => {
    try {
      return getByPointer(board, pointer) !== undefined;
    } catch {
      return false;
    }
  };
  const boxOf = kind === 'shape' ? /^(.+)-box-\d+$/.exec(name)?.[1] : undefined;
  return [`${home}/${kind}s/${pointerKey(name)}`, ...(boxOf === undefined ? [] : [`${home}/place/${pointerKey(boxOf)}/boxes`])].find(own);
}

/** Where in the board a place in the view document it is drawn from is: the part drawn there (`/parts/<id>`), and the
 *  item of a part made per item — or the shape or link drawn there. `undefined` for a place that is none. */
function partAt(board: Board, picture: ViewDocument, path: string): { path: string; item?: string } | undefined {
  let id: unknown;
  try {
    // A finding may be about a member of what is drawn: a shape's label.
    id = (getByPointer(picture, /^\/(?:nodes|decorations|connectors)\/\d+/.exec(path)?.[0] ?? path) as { id?: unknown } | undefined)?.id;
  } catch {
    return undefined;
  }
  if (typeof id !== 'string') return undefined;
  const drawing = drawingAt(board, id);
  if (drawing !== undefined) return { path: drawing };
  if (Object.hasOwn(board.parts, id)) return { path: `/parts/${pointerKey(id)}` };
  const cut = id.indexOf('/');
  const part = cut > 0 ? id.slice(0, cut) : undefined;
  return part !== undefined && Object.hasOwn(board.parts, part) ? { path: `/parts/${pointerKey(part)}`, item: id.slice(cut + 1) } : undefined;
}

/** A finding about the view document a board is drawn from, said of the board: at the part, naming the parts it names
 *  by where they are in the board — the writer never sees the view document. */
function inBoard<P extends { path?: string; message: string }>(board: Board, picture: ViewDocument, finding: P): P {
  const message = finding.message.replace(/\((\/[^)\s]+)\)/g, (whole, path: string) => {
    const named = partAt(board, picture, path);
    return named ? `(${named.path})` : whole;
  }).replace(/\/(?:decorations|connectors)\/\d+/g, path => partAt(board, picture, path)?.path ?? path);
  const at = finding.path ? partAt(board, picture, finding.path) : undefined;
  if (!at) return { ...finding, message };
  return { ...finding, path: at.path, message: at.item === undefined ? message : `${message} — its item "${at.item}"` };
}

/** Where the view document draws the part `focus` names ("/parts/pump"): its first node or grid item. */
function inPicture(picture: ViewDocument, focus: string): string {
  const named = /^\/parts\/(.+)$/.exec(focus);
  if (!named) throw new Error(`focus a part: "/parts/<id>" — not ${focus}`);
  const id = named[1]!.replace(/~1/g, '/').replace(/~0/g, '~');
  const drawn = (picture.kind === 'canvas' ? picture.nodes.map((n, i) => ({ id: n.id, at: `/nodes/${i}` })) : placedAt(picture).map(({ placed, at }) => ({ id: placed.id, at })))
    .find(p => p.id === id || p.id.startsWith(`${id}/`));
  if (!drawn) throw new Error(`nothing drawn for ${focus} — get_board gives the parts`);
  return drawn.at;
}

/** Refuses a pointer that starts at the answer of `get_board` rather than at the board in it: `document` is that answer's word, not the board's. */
function atBoard(pointer: string | undefined, where: string): void {
  if (pointer === undefined || !/^\/document(\/|$)/.test(pointer)) return;
  throw new Error(`${where}: a path starts at the board itself — write "${pointer.slice('/document'.length) || '/'}", without "/document" (that is only the name get_board answers the board under)`);
}

/** Refuses a patch with such a path in it. */
function patchAtBoard(patch: ReadonlyArray<{ path: string; from?: string }>): void {
  patch.forEach((operation, i) => {
    atBoard(operation.path, `operation ${i}`);
    atBoard(operation.from, `operation ${i}, from`);
  });
}

const pointerKey = (key: string) => key.replace(/~/g, '~0').replace(/\//g, '~1');

/** A board with nothing on it yet, of a kind. */
function emptyBoard(kind: 'grid' | 'canvas'): Board {
  return { parts: {}, layout: kind === 'grid' ? { kind: 'grid', items: [] } : { kind: 'canvas', size: [1600, 900], place: {} } };
}

/** Refuses a board that does not pass its check, as saving would — before anything is saved. */
function refuseInvalid(issues: Array<{ path: string; message: string }>, message: string): void {
  if (issues.length > 0) throw new UBoardApiError(400, { code: 'INVALID_DOCUMENT', issues: issues.slice(0, 50), message });
}

async function tool(run: () => Promise<unknown> | unknown): Promise<ToolResult> {
  try {
    return ok(await run());
  } catch (error) {
    return failed(error);
  }
}

/** What to do when a source could not be read, by the reason — a reading that failed says where to go next; without
 *  it, an assistant that cannot find a path keeps guessing new ones. */
const UNREAD: Record<string, string> = {
  address:
    'The source has nothing at this path. Its paths are in its description (list_sources) or its own documentation — read that, or ask the person for the request (the path and its query); do not guess them.',
  auth: 'The source refused the credential it was given. Its owner fixes that in the console; a board cannot.',
  throttled: 'The source asks for fewer requests. Wait before reading it again.',
  format: 'The source answered, but not with JSON — this path is not one a binding can read.',
  source:
    'The source answered, but said in its answer that it could not serve the request — its words are in message (a key it does not accept, a query it rejects, a spent quota). A key is fixed by the source’s owner in the console; a query, by the path.',
  transport: 'The source could not be reached. Try again later, or ask the person whether it is up.',
};

const boardIdSchema = z.string().min(1).max(100).describe('The board id, from list_boards.');
const revision = z.number().int().positive().optional().describe('The revision the change was made against (from get_board). A board saved since answers 412.');
/** Said when a writer nests an object in its own first key — the commonest shape mistake, and one the plain schema
 *  error ("expected one of …") does not explain. */
const WRAPPED = (key: string, shape: string) => (issue: { input?: unknown }) =>
  typeof issue.input === 'object' && issue.input !== null && key in issue.input
    ? `this is wrapped in "${key}" — write ${shape} itself, not { "${key}": { … } }`
    : undefined;
const operation = z.object({
  op: z.enum(['add', 'remove', 'replace', 'move', 'copy', 'test'], { error: WRAPPED('op', '{ "op": "add", "path": "/…", "value": … }') }),
  path: z.string().describe('A JSON Pointer from the board itself: "/parts/pump" is a part, "/layout/items/-" appends to a grid.'),
  value: z.unknown().optional().describe('For add, replace and test.'),
  from: z.string().optional().describe('For move and copy.'),
});
const patch = z.array(operation).min(1).describe('A JSON Patch (RFC 6902).');
// `additionalProperties: true`, not the `{}` a passthrough object is written as: a widely used open-model tool-call
// parser (vLLM's, serving Qwen) rewrites the values under an empty schema — arrays came back as objects — and the
// model was told off for what it never sent.
const document = z
  .looseObject({})
  .superRefine((value, ctx) => {
    if ('parts' in value) return;
    const wrapper = Object.keys(value).find(key => typeof value[key] === 'object' && value[key] !== null && 'parts' in (value[key] as object));
    if (wrapper) ctx.addIssue({ code: 'custom', message: `this is wrapped in "${wrapper}" — write the board { … } itself, not { "${wrapper}": { … } }` });
  })
  .meta({ additionalProperties: true })
  .describe('A whole board: { data?, parts, layout, … } — describe("rules").');

/** A tool an assistant draws boards with: what the MCP server lists, and what any other host of a model (the
 *  console's chat panel) offers it — the same names, descriptions, inputs and answers. */
export interface BoardTool {
  name: string;
  description: string;
  inputSchema: z.ZodObject;
  /** What a client may assume without asking (MCP tool annotations). Every tool states them: an unstated hint reads as its
   *  protocol default — not read-only, destructive, open to the world — which makes a client ask before even a read. */
  annotations?: ToolHints;
  run(args: never): Promise<ToolResult>;
}

/** The MCP tool annotations a tool states. `readOnlyHint`: changes nothing. `destructiveHint`: for a tool that changes things,
 *  whether it may overwrite or remove what is there (false: it only adds). `idempotentHint`: calling it again with the same
 *  arguments changes nothing more. `openWorldHint`: its answer may depend on something outside the workspace's own records. */
export interface ToolHints {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

/** A tool that only reads the workspace's own records — boards, the source list, the rules. */
const READS_RECORDS: ToolHints = { readOnlyHint: true, openWorldHint: false };
/** A tool that only reads, and whose answer may come from beyond the workspace's records: the server draws a board from its
 *  data sources, and a source's description or a request to it is read from where the source lives. */
const READS_BEYOND: ToolHints = { readOnlyHint: true, openWorldHint: true };
/** A tool that changes a board by what it names, and may overwrite or remove what stands there (a store that holds
 *  a board's revisions can be offered `revert_board`; a server keeps them for the console). */
const CHANGES_BOARD: ToolHints = { destructiveHint: true };

/** How many changed places one answer names, and how many revisions `board_history` lists. */
const CHANGES_SAID = 30;
const REVISIONS_SAID = 20;

/** The tools that need a store that is a whole workspace: the boards' list and lifecycle, what a board shows now, and the making and
 *  describing of data sources. A document on its own has one board, so it offers the rest. */
const WORKSPACE_TOOLS: ReadonlySet<string> = new Set([
  'list_boards', 'board_state', 'create_board', 'delete_board', 'rename_board', 'describe_source', 'create_source',
]);
/** The tools that need a store with data sources to read: a workspace, or a document whose host gave it some. */
const SOURCE_TOOLS: ReadonlySet<string> = new Set(['list_sources', 'sample_source']);

/** What an assistant does about a connection reason that names no cause of its own — said once beside the parts, for the
 *  reasons that appear. The server says why a part is disconnected in a word; these say where to look. */
const REASON_HINTS: Record<string, string> = {
  address:
    "a part's field points at a value the answer does not have there. With a \"list\", a field's \"at\" is read inside one item of it — what sits beside the list in the answer (a count, a total) is out of its reach: read that with a read of its own that has no \"list\". sample_source shows every pointer that exists.",
  format: 'the answer is not the shape the read says (a list where there is none, text where JSON is expected). sample_source shows what the source answers.',
};

/** `board_state`'s answer with a `hints` entry for each reason a part carries that `REASON_HINTS` explains. */
function withReasonHints(state: unknown): unknown {
  const parts = (state as { parts?: Record<string, { reason?: string }> } | null)?.parts;
  if (!parts || typeof state !== 'object') return state;
  const hints: Record<string, string> = {};
  for (const { reason } of Object.values(parts)) if (reason !== undefined && REASON_HINTS[reason] !== undefined) hints[reason] = REASON_HINTS[reason];
  return Object.keys(hints).length > 0 ? { ...(state as object), hints } : state;
}

/** Parts an assistant points at while it answers, by id, each with a few characters to refer to it by — what `BoardView` takes as `pointAt`. */
export interface BoardPointing {
  parts: { id: string; label?: string }[];
  dim?: boolean;
}

export interface BoardToolsOptions {
  /** Shows the person the parts the assistant points at — a host gives it to its viewer as `pointAt` and takes it away with the next words
   *  (`null`: the assistant points at nothing any more). Without one there is no `point_at`. */
  onPoint?: (pointing: BoardPointing | null, board: string) => void | Promise<void>;
  /** Draws a saved board as a picture; without one there is no `look`. */
  looker?: Looker;
  /** Whether `board_state` is offered — it reads through the share route, which takes an API token, not a console
   *  session. True when left out. */
  boardState?: boolean;
  /** Whether `get_bundle` and `put_bundle` are offered: a board read and written as files. Off when left out — they are a
   *  second way to the same document, for an assistant that edits code and markup more than it moves parts. */
  bundle?: boolean;
  /** Whether `edit_text` is offered: a change inside one string of the board (an element's CSS, a template, a title) by the
   *  words around it, without sending the whole string. On when left out. */
  editText?: boolean;
  /** Whether `board_history` and `revert_board` are offered, and a change takes a `reason`: for a store that holds a board's revisions.
   *  Off when left out — every tool is read by the model in every conversation, and most only draw. */
  history?: boolean;
}

/**
 * The tools an AI assistant reads and draws a workspace's boards with, through `client`. Few tools, each a whole task;
 * reads take a JSON Pointer so only the part needed travels; changes are JSON Patches answered with the new revision
 * and advice — never the document again. Nothing here needs Node: the MCP server registers them, and a browser can
 * hand them to a model as they are.
 */
export function boardTools(store: BoardStore | WorkspaceStore, { looker, onPoint, boardState = true, bundle = false, editText = true, history = false }: BoardToolsOptions = {}): BoardTool[] {
  // The tools in WORKSPACE_TOOLS are offered only with a store that is a whole workspace on a server (the filter at the
  // end) — so in them `client` is one.
  const client = store as WorkspaceStore;
  const sources = sourcesOf(store);
  // A document's own host answers from what it holds; a workspace's sources are requests to elsewhere, not made for the sake of advice.
  const heldData = isWorkspaceStore(store) ? undefined : sources;
  /** The names a valid board reads by that its data does not have. Never in the way: what cannot be found out is not said. */
  const adviceOnData = async (board: unknown, answered?: Answered) => (heldData ? forBoard(await dataAdvice(board as Board, heldData, answered).catch(() => []), store.base) : []);
  // A store with one board needs none named. (Typed as it is for a workspace: the tools that read it as required are not
  // offered with a store of one board — `which` gives the id to the ones that are.)
  const boardId = (store.soleBoard === undefined ? boardIdSchema : boardIdSchema.optional().describe('The board id — leave it out: there is one board.')) as typeof boardIdSchema;
  const which = (board: string | undefined): string => {
    const id = board ?? store.soleBoard;
    if (id === undefined) throw new Error('say which board: its id, from list_boards');
    return id;
  };
  /**
   * What a change that was saved is answered with: the advice saving gave, the names it reads by that the data does not have, and the
   * advice about the layout `look` gives — parts drawn over one another, a text under a part. That is read from the board's picture and needs no drawing, so the writer learns
   * of an overlap in the answer of the change that made it, not a turn later in a picture. A read that fails after the save leaves
   * the answer as saving gave it: the change is kept either way. What the board was already advised of `before` the change is counted
   * and not said again: a drawing with things placed over it on purpose would otherwise be told so in the answer of every change.
   */
  const withAdvice = async (id: string, saved: Saved, before: SavedBoard | undefined): Promise<Saved & { standing?: string }> => {
    try {
      const word = (a: { path?: string; message: string }) => `${a.path}\n${a.message}`;
      const adviceOn = ({ document, picture }: SavedBoard) => lintViewDocument(picture, { geometryLimit: Infinity }).map(a => inBoard(document, picture, a));
      const known = new Set(saved.advice.map(word));
      const stood = new Set(before === undefined ? [] : adviceOn(before).map(word));
      const now = await store.getBoard(id);
      // Both readings are of what the sources answer now, asked once: a name is new when the change wrote it, not when a value moved.
      const answered: Answered = new Map();
      const [data, dataBefore] = await Promise.all([adviceOnData(now.document, answered), before && adviceOnData(before.document, answered)]);
      for (const a of dataBefore ?? []) stood.add(word(a));
      const layout = adviceOn(now);
      const fresh = (all: typeof layout, path: string) => {
        const said = all.filter(a => !known.has(word(a)) && !stood.has(word(a)));
        const more = said.length - ADVICE_LIMIT;
        return [...said.slice(0, ADVICE_LIMIT), ...(more > 0 ? [{ path, message: `and ${more} more like these — ${looker ? 'look' : 'validate'} says what stands` }] : [])];
      };
      const added = [...fresh(data, '/data'), ...fresh(layout, '/layout')];
      const standing = [...data, ...layout].filter(a => !known.has(word(a)) && stood.has(word(a))).length;
      const about = data.some(a => stood.has(word(a))) ? 'advice' : 'layout advice';
      return {
        ...saved,
        ...(added.length > 0 && { advice: [...saved.advice, ...added] }),
        ...(standing > 0 && { standing: `${standing} ${standing === 1 ? 'piece' : 'pieces'} of ${about} from before this change still ${standing === 1 ? 'stands' : 'stand'} — look says ${standing === 1 ? 'it' : 'them'}` }),
      };
    } catch {
      return saved;
    }
  };
  // The revisions these tools made of each board: a change refused because the board moved on may have been overtaken by the writer's own.
  const made = new Map<string, Set<number>>();
  const keep = (id: string, saved: Saved): Saved => {
    made.set(id, (made.get(id) ?? new Set()).add(saved.revision));
    return saved;
  };
  /** One change on `revision`. Refused because the board was saved since, and only by changes made here, it says so and which revision to send it on:
   *  a writer that sent two changes at once has nothing to read again. */
  const change = async (id: string, revision: number | undefined, run: () => Promise<Saved>): Promise<Saved> => {
    try {
      return keep(id, await run());
    } catch (error) {
      if (error instanceof UBoardApiError && error.status === 412 && revision !== undefined && error.body.revision !== undefined && error.body.revision > revision) {
        const now = error.body.revision;
        const own = made.get(id);
        if (own && Array.from({ length: now - revision }, (_, i) => revision + 1 + i).every(r => own.has(r))) {
          error.body.hint = `Nobody else changed it: your own change just before this one made it revision ${now}. If the two are about different places, send this one again as it is on revision ${now}; send changes one after another, each on the revision the last one answered.`;
        }
      }
      throw error;
    }
  };
  // Kept with the revision a change makes, by a store that holds them. (Typed as if it always were: where the history is not offered, no
  // `reason` is taken, so none arrives.)
  const heldOf = history ? store.revisions?.bind(store) : undefined;
  const reason = z.string().trim().min(1).max(300).optional().describe('Why, in the words of whoever asked: kept with the revision, for board_history.');
  const reasonOf = (heldOf === undefined ? {} : { reason }) as { reason: typeof reason };
  const tools: BoardTool[] = [];
  // The names of the tools this store is offered, known once all are defined — `describe` tells the assistant only of those.
  let offered: ReadonlySet<string> = new Set();
  function define<S extends z.ZodObject>(name: string, config: { description: string; inputSchema: S; annotations?: BoardTool['annotations'] }, run: (args: z.infer<S>) => Promise<ToolResult>): void {
    tools.push({ name, ...config, run: run as BoardTool['run'] });
  }

  define(
    'describe',
    {
      description: 'What a U-Board board can hold and how to write one. No topic: the list of topics. Start with "rules".',
      inputSchema: z.strictObject({
        topic: z.string().max(200).optional().describe(`One of: ${Object.keys(TOPICS).join(', ')}.`),
        pointer: z.string().max(200).optional().describe('With topic "schema": the JSON Pointer of one part, e.g. "/$defs/query".'),
      }),
      annotations: READS_RECORDS,
    },
    async ({ topic, pointer }) => tool(() => describeTopic(topic, pointer, offered))
  );

  define(
    'list_boards',
    { description: "The workspace's boards: id, name, kind (canvas or grid), when last saved.", inputSchema: z.strictObject({}), annotations: READS_RECORDS },
    async () => tool(async () => ({ workspace: (await client.tokenInfo()).workspace, boards: await client.listBoards() }))
  );

  define(
    'get_board',
    {
      description: 'A board, or one part of it by JSON Pointer ("/parts/pump", "/data", "/layout"), with its revision.',
      inputSchema: z.strictObject({
        board: boardId,
        pointer: z.string().max(200).optional().describe('A JSON Pointer into the board. Omit for the whole board.'),
      }),
      annotations: READS_BEYOND,
    },
    async ({ board, pointer }) =>
      tool(async () => {
        atBoard(pointer, 'pointer');
        const found = await store.getBoard(which(board));
        const { document: read, app } = pointer ? { document: found.document, app: undefined } : readWithBase(found.document, store.base);
        const asked = pointer ? getByPointer(read, pointer) : read;
        // One string asked for by its own pointer is given as it is: that is how an embedded file is read.
        const { value, leftOut } = typeof asked === 'string' ? { value: asked, leftOut: 0 } : withoutFiles(asked);
        return {
          id: found.id,
          name: found.name,
          revision: found.revision,
          kind: read.layout.kind,
          ...(pointer ? { pointer, value } : { document: value }),
          ...(app && { app }),
          ...(leftOut > 0 && { note: LEFT_OUT_NOTE }),
        };
      })
  );

  if (bundle) {
    define(
      'get_bundle',
      {
        description:
          `A board as files: ${BOARD_FILE} (parts, layout, states, skin — where an element's code or the background picture moved out it holds { "$file": path }), elements/<name>.html|.css|.js (an element's template, style, script; a name that is not word characters and dashes is percent-encoded), background.svg. Without files: the list with sizes and ${BOARD_FILE}; with files: the text of those.`,
        inputSchema: z.strictObject({
          board: boardId,
          files: z.array(z.string().max(200)).min(1).max(50).optional().describe('Paths to read, from the list. Omit for the list and board.json.'),
        }),
        annotations: READS_BEYOND,
      },
      async ({ board, files }) =>
        tool(async () => {
          const found = await store.getBoard(which(board));
          const all = toBundle(found.document);
          const wanted = files ?? [BOARD_FILE];
          const unknown = wanted.filter(path => !(path in all));
          if (unknown.length > 0) throw new Error(`no such file in this board's bundle: ${unknown.join(', ')} — the files are ${Object.keys(all).join(', ')}`);
          const contents = withoutFiles(Object.fromEntries(wanted.map(path => [path, all[path]])));
          return {
            id: found.id,
            name: found.name,
            revision: found.revision,
            files: Object.entries(all).map(([path, text]) => ({ path, bytes: new TextEncoder().encode(text).length })),
            contents: contents.value,
            ...(contents.leftOut > 0 && { note: LEFT_OUT_NOTE }),
          };
        })
    );

    define(
      'put_bundle',
      {
        description:
          'Saves a board from files, checked as any change is. `files` ({ path: whole text }) replace the files of the same path in the board as it is saved (get_bundle lists them); `edits` ([{ file, old, new }]) change a file in place — `old` is text that stands exactly once in it, `new` takes its place — so a long style or markup is not sent again for a small change. Files first, then edits; the rest stays as it is. A new element is its entry in board.json with a { "$file": path } mark and its files. Answers the new revision and advice; an issue names the file it is in.',
        inputSchema: z.strictObject({
          board: boardId,
          revision,
          files: z.record(z.string().max(200), z.string()).optional().describe('{ path: text } — the whole text of each file.'),
          edits: z
            .array(z.strictObject({ file: z.string().max(200), old: z.string().min(1), new: z.string() }))
            .min(1)
            .max(50)
            .optional()
            .describe('Changes made inside a file: `old` stands exactly once in it, `new` replaces it.'),
          ...reasonOf,
        }).refine(({ files, edits }) => (files !== undefined && Object.keys(files).length > 0) || edits !== undefined, { error: 'give files, edits, or both' }),
        annotations: CHANGES_BOARD,
      },
      async ({ board, revision, files, edits, reason }) =>
        tool(async () => {
          const id = which(board);
          const found = await store.getBoard(id);
          const all = toBundle(found.document);
          const next = fromBundle(withEdits({ ...all, ...withFiles(files, all) }, withFiles(edits ?? [], all)));
          try {
            // on the revision the files were read at, unless the caller names one: the merge is of what was there
            return await withAdvice(id, await change(id, revision, () => store.putDocument(id, next, revision ?? found.revision, reason)), found);
          } catch (error) {
            if (error instanceof UBoardApiError && error.body.issues) error.body.issues = error.body.issues.map(issue => ({ ...issue, file: whereIs(next, issue.path).file }));
            throw error;
          }
        })
    );
  }

  if (boardState) {
    define(
      'board_state',
      {
        description:
          'What a saved board shows now, part by part: the state each part is in (its states rule), its connection quality and why, how old its data is — no values, a few hundred bytes. Ask it before look to check what a change does to the states; look shows how it is drawn.',
        inputSchema: z.strictObject({ board: boardId }),
        annotations: READS_BEYOND,
      },
      async ({ board }) => tool(async () => withReasonHints(await client.getBoardState(board)))
    );
  }

  define(
    'create_board',
    {
      description: 'Makes a board of a kind ("grid" for an ordinary dashboard, "canvas" to place over a drawing), optionally with a whole first board.',
      inputSchema: z.strictObject({
        name: z.string().min(1).max(200),
        kind: z.enum(['grid', 'canvas']),
        document: document.optional(),
      }),
      // adds a board of its own — nothing that stands is overwritten or removed
      annotations: { destructiveHint: false, openWorldHint: false },
    },
    async ({ name, kind, document }) =>
      tool(async () => {
        // A refused first board makes no board: checked here first, as the server would — and should the server still
        // refuse it, the board just made is taken away again, so a retry never leaves empty boards behind.
        const first = (withFiles(document, undefined) as unknown as Board | undefined) ?? emptyBoard(kind);
        const { issues } = checkBoard(first);
        const laidOut = (first as { layout?: { kind?: unknown } }).layout?.kind;
        if (laidOut !== undefined && laidOut !== kind) issues.unshift({ path: '/layout/kind', message: `expected "${kind}", the kind asked for — got "${String(laidOut)}"` });
        refuseInvalid(issues, 'no board was made — fix the board and call create_board again');
        const created = await client.createBoard(name, kind);
        try {
          return await client.putDocument(created.id, first, created.revision);
        } catch (error) {
          await client.deleteBoard(created.id).catch(() => {});
          if (error instanceof UBoardApiError) error.body.message = 'no board was made — the server refused the board';
          throw error;
        }
      })
  );

  define(
    'delete_board',
    {
      description:
        'Deletes a board for good — one you made and no longer need, or one the user asked you to remove. A data source is removed by a person in the console.',
      inputSchema: z.strictObject({ board: boardId }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ board }) =>
      tool(async () => {
        await client.deleteBoard(board);
        return { deleted: board };
      })
  );

  define(
    'rename_board',
    {
      description:
        'Renames a board. Its id stays, and with it the links it is shared by and its history — rename it rather than making a new board and deleting the old one. The name is not part of the document.',
      inputSchema: z.strictObject({ board: boardId, name: z.string().trim().min(1).max(200) }),
      // only the name changes: the id, the links it is shared by and its history stay, and renaming back undoes it
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ board, name }) =>
      tool(async () => {
        const saved = await client.renameBoard(board, name);
        return { id: saved.id, name: saved.name, revision: saved.revision };
      })
  );

  if (editText) {
    define(
      'edit_text',
      {
        description:
          'Changes text inside strings of a board and saves it, as patch_board does: each of `edits` names the string by `pointer` (an element’s "/elements/<name>/style" or "/template", a title …), `old` is text that stands exactly once in it by then, `new` replaces it. All are made or none. Answers the new revision and advice.',
        inputSchema: z.strictObject({
          board: boardId,
          revision,
          edits: z
            .array(
              z.strictObject({
                pointer: z.string().max(200).describe('A JSON Pointer to a string of the board.'),
                old: z.string().min(1).describe('Text that stands exactly once in that string — copy it exactly as get_board gives it.'),
                new: z.string().describe('What replaces it.'),
              })
            )
            .min(1)
            .max(50),
          ...reasonOf,
        }),
        annotations: CHANGES_BOARD,
      },
      async ({ board, revision, edits, reason }) =>
        tool(async () => {
          const id = which(board);
          const found = await store.getBoard(id);
          // the strings as they are after each edit, so two edits in one string find their words in what the first left
          const changed = new Map<string, string>();
          withFiles(edits, found.document).forEach(({ pointer, old, new: replacement }, i) => {
            atBoard(pointer, `edits[${i}]`);
            const text = changed.get(pointer) ?? getByPointer(found.document, pointer);
            if (typeof text !== 'string') throw new Error(`edits[${i}]: ${pointer} is not a string — edit_text changes text inside a string; patch_board changes the rest`);
            const first = text.indexOf(old);
            if (first < 0) throw new Error(`edits[${i}]: the text to replace is not in ${pointer} — copy it exactly, as get_board gives it`);
            if (text.indexOf(old, first + 1) >= 0) throw new Error(`edits[${i}]: the text to replace stands more than once in ${pointer} — add the words around it that make it one place`);
            changed.set(pointer, text.slice(0, first) + replacement + text.slice(first + old.length));
          });
          const patch = [...changed].map(([path, value]) => ({ op: 'replace' as const, path, value }));
          return withAdvice(id, await change(id, revision, () => store.patchDocument(id, patch, revision ?? found.revision, reason)), found);
        })
    );
  }

  /**
   * Draws a saved board as its viewers see it, and what `look` answers of it: the picture (when the looker takes one) and a body — the
   * status, what went wrong while drawing, the advice that still stands. One place, so `look` and a change that asks to be drawn
   * (`patch_board` with `look`) answer alike.
   */
  const draw = looker
    ? async (id: string, { focus, appearance, width = 1600, height = 900 }: { focus?: string; appearance?: 'light' | 'dark'; width?: number; height?: number }) => {
      const found = await store.getBoard(id);
      const read = found.document;
      // What the viewers' page draws: the board's picture, made by the server with its data's items.
      const { picture } = found;
      const { image, report } = await looker.look({ board: id, focus: focus && inPicture(picture, focus), appearance, width, height }, picture);
      // What saving advised stands until it is fixed: the picture's last word must not read as «nothing wrong» over it.
      // Up close, every layout finding is read before keeping the part's own — a fold past the limit would hide some.
      const layout = lintViewDocument(picture, focus ? { geometryLimit: Infinity } : {}).map(a => inBoard(read, picture, a));
      const advice = [...forBoard([...checkBoard(read).advice, ...(await classAdvice(read))], store.base), ...(await adviceOnData(read)), ...layout].filter(a => !focus || concerns(a, focus));
      // A folded line stands for the findings it counts.
      const left = advice.reduce((n, a) => n + ((a as { count?: number }).count ?? 1), 0);
      // What went wrong while drawing is the whole board's; up close, only the part's — as its advice is.
      const seen = [
        ...report.problems.map(p => inBoard(read, picture, p)),
        ...placementProblems(found.unplaced, found.notLists, found.frames),
        ...(focus ? [] : emptyProblems(picture)),
      ];
      const problems = focus ? seen.filter(p => concerns(p, focus)) : seen;
      const said = { revision: found.revision, status: lookStatus(problems.length, left, focus, focus ? 0 : report.quality.disconnected ?? 0, focus ? 0 : report.unchecked ?? 0, focus ? 0 : report.console.length, report.design?.length ?? 0), ...report, problems, advice };
      return { image, body: said };
    }
    : undefined;

  define(
    'patch_board',
    {
      description: 'Changes part of a board with a JSON Patch, applied entirely or not at all, and saves it. Answers the new revision and advice.',
      inputSchema: z.strictObject({ board: boardId, revision, patch, ...reasonOf, ...(draw ? { look: z.boolean().optional().describe('Also draw it: the answer of look.') } : {}) }),
      annotations: CHANGES_BOARD,
    },
    async ({ board, revision, patch, look, reason }) => {
      try {
        const id = which(board);
        patchAtBoard(patch);
        // A board that cannot be read is patched as sent: reading it only makes the answer better, and saving has the last word.
        const read = () => store.getBoard(id).catch(() => undefined);
        const found = await read();
        const before = found?.document;
        const whole = withFiles(patch, before);
        const kept = await change(id, revision, () => store.patchDocument(id, before === undefined ? whole : completePatch(before, whole) as typeof patch, revision, reason));
        const gone = before === undefined ? [] : overwritten(before, (await read())?.document, patch);
        const saved = await withAdvice(id, gone.length > 0 ? { ...kept, advice: [...gone, ...kept.advice] } : kept, found);
        if (!look || !draw) return ok(saved);
        // The change is kept either way: a picture that could not be taken leaves the answer as saving gave it, and says so.
        try {
          const { image, body } = await draw(id, {});
          const said = { type: 'text' as const, text: JSON.stringify({ ...saved, ...body }) };
          return { content: image ? [{ type: 'image' as const, data: image, mimeType: 'image/png' }, said] : [said] };
        } catch (error) {
          return ok({ ...saved, look: `not drawn: ${error instanceof Error ? error.message : String(error)} — the change is saved; look tries again` });
        }
      } catch (error) {
        return failed(error);
      }
    }
  );

  if (heldOf) {
    const said = (changes: BoardChange[]) => ({ changes: changes.slice(0, CHANGES_SAID), ...(changes.length > CHANGES_SAID && { more: changes.length - CHANGES_SAID }) });
    const heldAt = (held: BoardRevision[], wanted: number): BoardRevision => {
      const found = held.find(kept => kept.revision === wanted);
      if (!found) throw new Error(`revision ${wanted} is not held — those that are: ${held.map(kept => kept.revision).join(', ')}`);
      return found;
    };

    define(
      'board_history',
      {
        description:
          'What changed in the board, newest first: each revision with when, why (the reason given with it) and the places it changed — not their values. With `since`, everything that differs between that revision and the board now, as one list: what to tell a person who asks what was changed.',
        inputSchema: z.strictObject({ board: boardId, since: z.number().int().positive().optional().describe('A revision: compare the board now with it.') }),
        annotations: READS_RECORDS,
      },
      async ({ board, since }) =>
        tool(async () => {
          const held = await heldOf(which(board));
          const now = held.at(-1)!;
          if (since !== undefined) return { revision: now.revision, since, ...said(boardChanges(heldAt(held, since).document, now.document)) };
          const revisions = held.map(({ document, ...kept }, i) => ({ ...kept, ...(i > 0 && said(boardChanges(held[i - 1]!.document, document))) })).reverse();
          return { revision: now.revision, revisions: revisions.slice(0, REVISIONS_SAID), ...(revisions.length > REVISIONS_SAID && { older: `${revisions.length - REVISIONS_SAID} more are held, back to revision ${held[0]!.revision}` }) };
        })
    );

    define(
      'revert_board',
      {
        description:
          'Puts the board back as it was at a revision, whole, and saves that as a new revision — one step back over every change made since, and it can itself be gone back on. Use it when asked to undo, rather than writing old values again. Answers the new revision and the places that changed.',
        inputSchema: z.strictObject({ board: boardId, to: z.number().int().positive().describe('The revision to go back to: the one before the change to undo — board_history lists them.'), revision, ...reasonOf }),
        annotations: CHANGES_BOARD,
      },
      async ({ board, to, revision, reason }) =>
        tool(async () => {
          const id = which(board);
          const held = await heldOf(id);
          const now = held.at(-1)!;
          // What the app gives is as it is now, whatever the board had then: going back is about the board's own.
          const then = heldAt(held, to).document;
          const document = store.base === undefined ? then : withBase(then, store.base);
          const changes = boardChanges(now.document, document);
          if (changes.length === 0) throw new Error(`the board is already as it was at revision ${to} — nothing was saved`);
          const saved = await change(id, revision, () => store.putDocument(id, document, revision ?? now.revision, reason ?? `Back to revision ${to}`));
          return { ...saved, ...said(changes) };
        })
    );
  }

  define(
    'validate',
    {
      description: 'Checks without saving: a whole board, the saved board with a patch, or — with neither — the saved board. Answers issues (each with its path) and advice.',
      inputSchema: z.strictObject({ document: document.optional(), board: boardId.optional(), patch: patch.optional() }),
      annotations: READS_BEYOND,
    },
    async ({ document, board, patch }) =>
      tool(async () => {
        if (patch) patchAtBoard(patch);
        // Marks in a document the writer sends stand for the files of the board it is written for, when that is known.
        const target = document !== undefined && (board !== undefined || store.soleBoard !== undefined) ? await store.getBoard(which(board)).then(found => found.document, () => undefined) : undefined;
        let candidate: unknown = withFiles(document, target);
        let revision: number | undefined;
        if (candidate === undefined) {
          if (!board && store.soleBoard === undefined) throw new Error('give a document, or say which board: its id, from list_boards');
          const current = await store.getBoard(which(board));
          // No patch: the board as it is saved, nothing changes — so there is no revision to send a change on.
          if (patch) revision = current.revision;
          candidate = patch ? applyJsonPatch(current.document, completePatch(current.document, withFiles(patch, current.document)) as typeof patch) : current.document;
        }
        const refused = patch ? baseIssues(candidate, store.base) : [];
        if (store.base !== undefined) candidate = withBase(candidate as Board, store.base);
        const checked = checkBoard(candidate);
        const { issues, advice } = withoutFiles({ issues: [...refused, ...checked.issues], advice: forBoard(checked.advice, store.base) }).value;
        // As saving advises: a read whose source is not one of the workspace's, or a name the data a host holds does not have. A board with
        // no sources has none unknown to it — advising there would only call every read wrong.
        if (issues.length === 0 && isWorkspaceStore(store)) advice.push(...sourceAdvice(candidate as Board, await store.listSources()));
        if (issues.length === 0) advice.push(...forBoard<BoardFinding>(await classAdvice(candidate as Board), store.base), ...(await adviceOnData(candidate)));
        // A check of a change to a board saves nothing: say so, with the revision the change is to be sent on — a
        // writer that took the check for the save sends the next patch on a revision the board never reached.
        const unsaved = revision !== undefined && issues.length === 0 && { next: `nothing is saved yet — send this patch with patch_board, on revision ${revision}` };
        // A document the writer sent is not saved either: a writer that takes «valid» for «written» keeps checking drafts and never writes.
        const unsavedDocument = document !== undefined && issues.length === 0 && { next: 'nothing is saved — this checked the document you sent; to put it on the board, add its parts with patch_board' };
        return { valid: issues.length === 0, issues, advice, ...unsaved, ...unsavedDocument };
      })
  );

  if (looker) {
    define(
      'look',
      {
        description: looker.picture === false
          ? 'Draws a saved board as its viewers see it and answers what went wrong while drawing (problems: an element’s error, a widget whose content runs past its box or is cut off inside it, a value drawn as “[object Object]” or “NaN”, values not live) and the advice that stands (parts drawn over one another) — no picture. Fix what it reports and advises. `focus` a part for only its problems and advice.'
          : 'Draws a saved board as its viewers see it and answers a picture of it, with what went wrong while drawing (problems: an element’s error, a widget whose content runs past its box or is cut off inside it, a value drawn as “[object Object]” or “NaN”, values not live) and the advice that stands (parts drawn over one another). Fix what you see and what it advises. `focus` a part to see it up close — and only its problems and advice.',
        inputSchema: z.strictObject({
          board: boardId,
          focus: z.string().max(200).optional().describe('One part: "/parts/<id>".'),
          appearance: z.enum(['light', 'dark']).optional().describe('Draw it on this paper instead of the board’s own — to check the other one.'),
          width: z.number().int().min(320).max(2560).optional().describe('The screen width, px (1600).'),
          height: z.number().int().min(240).max(1600).optional().describe('The screen height, px (900).'),
        }),
        annotations: READS_BEYOND,
      },
      async ({ board, focus, appearance, width = 1600, height = 900 }) => {
        try {
          const { image, body } = await draw!(which(board), { focus, appearance, width, height });
          const said = { type: 'text' as const, text: JSON.stringify(body) };
          return { content: image ? [{ type: 'image' as const, data: image, mimeType: 'image/png' }, said] : [said] };
        } catch (error) {
          return failed(error);
        }
      }
    );
  }

  if (onPoint) {
    define(
      'point_at',
      {
        description:
          'Points at parts of the board on the person’s screen while you answer: each is ringed, with a short label your words can refer to, the others fade and the view moves there. Nothing is written — the board stays as it is, for everyone. Use it when a question is about what the board shows; change the board (patch_board) only when asked to. An empty `parts` ends it.',
        inputSchema: z.strictObject({
          board: boardId,
          parts: z
            .array(
              z.strictObject({
                part: z.string().min(1).max(200).describe('The part: its id ("pump"), one of those it makes per item ("pump/P1"), or its path ("/parts/pump").'),
                label: z.string().min(1).max(24).optional().describe('A few characters shown at it: "1", "Check first".'),
              })
            )
            .max(20),
          dim: z.boolean().optional().describe('Fade the other parts (true).'),
        }),
        annotations: READS_BEYOND,
      },
      async ({ board, parts, dim }) =>
        tool(async () => {
          const id = which(board);
          if (parts.length === 0) {
            await onPoint(null, id);
            return { pointing: [] };
          }
          const { picture } = await store.getBoard(id);
          const drawn = placedAt(picture).map(({ placed }) => placed.id);
          const named = parts.map(({ part, label }) => ({ id: part.startsWith('/parts/') ? part.slice('/parts/'.length).replace(/~1/g, '/').replace(/~0/g, '~') : part, ...(label !== undefined && { label }) }));
          const unknown = named.filter(({ id }) => !drawn.some(part => part === id || part.startsWith(`${id}/`)));
          if (unknown.length > 0) throw new Error(`the board draws no part ${unknown.map(({ id }) => `"${id}"`).join(', ')} — it draws: ${drawn.slice(0, 60).join(', ')}${drawn.length > 60 ? `, … ${drawn.length - 60} more` : ''}. Nothing was pointed at`);
          await onPoint({ parts: named, ...(dim !== undefined && { dim }) }, id);
          return { pointing: named.map(({ id }) => id), next: 'say in your answer what each label is; the board itself is unchanged' };
        })
    );
  }

  define(
    'list_sources',
    {
      description: heldData
        ? "The data sources this board can read: id (a data read's `from`), name, what each answers in words, and the paths it answers where they are listed. sample_source shows an answer's shape."
        : "The workspace's data sources: id (a data read's `from`), name, the description its owner wrote — the paths it answers and what each holds — and, for one called over HTTP, its base URL and how it authenticates; for one that answers what is stored (`static`), the paths it has answers at and whether they are example data (`sample`). Never a credential.",
      inputSchema: z.strictObject({}),
      annotations: READS_RECORDS,
    },
    async () =>
      tool(async () => ({
        // A static source's answers are read with sample_source, path by path — listed, they could be a table each.
        sources: (await client.listSources()).map(({ answers, ...source }) => (answers === undefined ? source : { ...source, paths: Object.keys(answers) })),
      }))
  );

  define(
    'describe_source',
    {
      description:
        "What a data source says about itself, from the description document its owner named for it (OData $metadata, an OpenAPI document): the paths it answers and, for each, the fields of what it answers with — their types, the key, what it relates to — and the query options it accepts. A page of entries at a time; pass `entry` for one in full. A source with a `descriptionDocument` in list_sources has this. Use it to find a path and its fields; sample_source shows a real answer.",
      inputSchema: z.strictObject({
        source: z.string().min(1).max(100).describe('The data source id, from list_sources — or its name, when no other source has it.'),
        entry: z.string().min(1).max(2000).optional().describe('One entry’s path as a page lists it ("/People", "/pet/{petId}"): its fields, key, relations and query options, whole.'),
        offset: z.number().int().min(0).optional().describe('Without `entry`: how many entries to skip. Default 0.'),
        limit: z.number().int().min(1).max(200).optional().describe('Without `entry`: how many entries a page holds. Default 50.'),
      }),
      annotations: READS_BEYOND,
    },
    async ({ source, entry, offset, limit }) =>
      tool(async () => {
        const id = await sourceId(source);
        try {
          return { source: id, ...(await client.getCatalog(id, { ...(entry !== undefined && { entry }), ...(offset !== undefined && { offset }), ...(limit !== undefined && { limit }) })) };
        } catch (error) {
          if (entry !== undefined && error instanceof UBoardApiError && error.status === 404) throw new Error(`the source's description has no entry "${entry}" — describe_source without \`entry\` lists the paths`);
          throw error;
        }
      })
  );

  /** A data source's id from what a person gave: its id, or else its name (case and spaces aside) when only one source
   *  has it. */
  async function sourceId(source: string): Promise<string> {
    const sources = await client.listSources();
    if (sources.some(s => s.id === source)) return source;
    const key = source.trim().toLowerCase();
    const named = sources.filter(s => s.name.trim().toLowerCase() === key);
    if (named.length > 1) throw new UBoardApiError(404, { code: 'NOT_FOUND', message: `${named.length} sources are named "${source}" — use one's id: ${named.map(s => s.id).join(', ')}` });
    if (named.length === 0) throw new UBoardApiError(404, { code: 'NOT_FOUND' });
    return named[0].id;
  }

  define(
    'sample_source',
    {
      description:
        "Reads a request from a data source and answers what the response looks like — each value's JSON Pointer, type and an example, and for each list of objects the fields that tell its items apart — not the response itself. Use it to choose a binding's ref.",
      inputSchema: z.strictObject({
        source: z.string().min(1).max(100).describe('The data source id, from list_sources — or its name, when no other source has it.'),
        path: z.string().min(1).max(2000).describe('The request, relative to the source’s base URL: "/api/readings?line=1".'),
        timeZone: z
          .string()
          .min(1)
          .max(64)
          .optional()
          .describe('For a path with time places ({{now:yyyyMMdd}}): the IANA zone whose clock they are read on, as the binding will have it.'),
        requestTime: z
          .strictObject({ delaySeconds: z.number().min(0).optional(), stepSeconds: z.number().gt(0).optional() })
          .optional()
          .describe('For a path with time places: the binding’s requestTime, so the request asks for the time the binding will.'),
      }),
      // a request to the source, which answers from beyond the workspace; it changes nothing there
      annotations: READS_BEYOND,
    },
    async ({ source, path, timeZone, requestTime }) =>
      tool(async () => {
        const { id, read } = await readSource(source, { path, ...(timeZone && { timeZone }), ...(requestTime && { requestTime }) });
        // Named by its name: the answer gives the id, which is what a binding's adapter takes.
        const named = id !== source ? { source: id, note: `"${source}" is this source's name; a binding's adapter takes its id` } : {};
        if (read.quality === 'disconnected') return { ...named, read: false, reason: read.reason, message: read.message, next: UNREAD[read.reason ?? ''] ?? UNREAD.transport };
        return { ...named, read: true, quality: read.quality, shape: shapeOf(read.value) };
      })
  );

  /** A request read from a source named as people name it — by its id, or else by its name (case and spaces aside) when
   *  only that one source has it. Two of the same name are not guessed between: their ids are said instead. */
  async function readSource(source: string, ref: ResolveRef): Promise<{ id: string; read: Awaited<ReturnType<WorkspaceStore['resolve']>> }> {
    try {
      return { id: source, read: await client.resolve(source, ref) };
    } catch (error) {
      if (!(error instanceof UBoardApiError && error.status === 404)) throw error;
      const key = source.trim().toLowerCase();
      const named = (await client.listSources()).filter(s => s.name.trim().toLowerCase() === key);
      if (named.length > 1) throw new UBoardApiError(404, { code: 'NOT_FOUND', message: `${named.length} sources are named "${source}" — use one's id: ${named.map(s => s.id).join(', ')}` });
      if (named.length === 0) throw error;
      return { id: named[0].id, read: await client.resolve(named[0].id, ref) };
    }
  }

  define(
    'create_source',
    {
      description:
        'Makes a data source that needs no credential: a public or internal API with no key (`baseUrl`), or — when no source has the values yet — one that answers what you store in it (`answers`), read by path as any source is; mark example values `sample: true`, and say the board shows example data. A source that needs a key, token or OAuth is made by a person in the console — ask them, then use its id.',
      inputSchema: z.strictObject({
        name: z.string().min(1).max(200),
        baseUrl: z.string().url().max(2000).optional().describe('Where the requests go, e.g. "https://api.example.com". Not with `answers`.'),
        answers: z
          .array(
            z.strictObject({
              path: z.string().regex(/^\/[^?]*$/).max(2000).describe('The request path it answers at: "/equipment" (a query in a read is ignored).'),
              answer: z.unknown().describe('What it answers there, as an HTTP source would: an object, a list of rows, a value.'),
            })
          )
          .min(1)
          .max(50)
          .optional()
          .describe('A source that answers what is stored in it, by path — example data or a reference table. Not with `baseUrl`.'),
        sample: z.boolean().optional().describe('With `answers`: they are example data — a board that reads them says so under it.'),
        attribution: z.strictObject({ text: z.string().min(1).max(200), url: z.string().url().optional() }).optional().describe('How the source asks to be credited, shown under a board that uses it.'),
        description: z.string().min(1).max(2000).optional().describe('The paths it answers and what each holds, for whoever binds to it next: "GET /readings?line=N — one row per machine, by id".'),
        sourceError: z
          .strictObject({
            path: z.string().regex(/^\/./).describe('A JSON Pointer to the status the source writes in its answer: "/code", "/response/header/resultCode".'),
            ok: z.array(z.string().min(1)).min(1).optional().describe('The statuses that mean success ("00"). Absent: the source writes a status there only when it fails.'),
            messagePath: z.string().regex(/^\/./).optional().describe('A JSON Pointer to its words for the error: "/message".'),
          })
          .optional()
          .describe('For a source that answers an error with success (HTTP 200) and a status in the body — where it says so, so a read fails with its words instead of a missing value.'),
      }),
      // adds a source of its own; no tool here overwrites or removes one
      annotations: { destructiveHint: false },
    },
    async ({ name, baseUrl, answers, sample, attribution, description, sourceError }) =>
      tool(async () => {
        if ((baseUrl === undefined) === (answers === undefined)) throw new Error('give a source either a `baseUrl` (an API it calls) or `answers` (what it answers by path), not both or neither');
        if (answers !== undefined) {
          if (sourceError !== undefined) throw new Error('`sourceError` is for a source called over HTTP — a source with `answers` answers what you stored');
          const byPath = Object.fromEntries(answers.map(({ path, answer }) => [path, answer]));
          return { source: await client.createSource({ name, answers: byPath, ...(sample !== undefined && { sample }), attribution, description }) };
        }
        if (sample !== undefined) throw new Error('`sample` is for a source with `answers`');
        return { source: await client.createSource({ name, baseUrl: baseUrl!, attribution, description, sourceError }) };
      })
  );

  const offeredTools = isWorkspaceStore(store) ? tools : tools.filter(tool => !WORKSPACE_TOOLS.has(tool.name) && (sources !== undefined || !SOURCE_TOOLS.has(tool.name)));
  offered = new Set(offeredTools.map(tool => tool.name));
  return offeredTools;
}
