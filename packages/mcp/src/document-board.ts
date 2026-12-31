import { applyJsonPatch, pictureOf, readerOf, toViewDocument, withBase, type Board, type BoardBase } from '@iyulab/u-board/domain';
import { checkBoard, emptyBoard } from '@iyulab/u-board/check';
import { classAdvice } from '@iyulab/u-board/classes';
import type { ViewDocument, ViewKind } from '@iyulab/u-board/picture';
import { baseIssues, forBoard, keptAdvice } from './base.js';
import { UBoardApiError, type Saved, type SavedBoard } from './client.js';
import { REVISION_LIMIT, type BoardRevision } from './history.js';
import { storeSources, type BoardSource, type StoreSources } from './sources.js';
import type { BoardStore } from './store.js';

/** The id the one board of a document goes by — a tool that is given none means it. */
export const DOCUMENT_BOARD_ID = 'board';

/** The items a part made per item stands for when no data is read: none — a document alone has no data to read. */
const NO_ITEMS = { keysOf: () => [], rowsOf: () => [] };

type Finding = { path: string; message: string };

export interface DocumentBoardOptions {
  /** What the board is called in `get_board`; "board" when left out. */
  name?: string;
  /** The revision the board is at, when the host keeps its own count; 1 when left out. A change made on a revision the board
   *  has moved past is refused, as a server refuses it. */
  revision?: number;
  /** Writes the board a change produced — to a database, a file, wherever the host keeps it. A change is answered only once
   *  this has resolved, and is undone when it rejects, so the store never says "saved" for what the host did not keep. The second argument
   *  is the revision that was made — its number, when, and why: kept by the host, it is what `revisions` takes back. */
  save?: (document: Board, revision: BoardRevision) => Promise<void>;
  /** Revisions made before this store was opened, as `save` handed them over, so an assistant can say what changed and go back past the
   *  start of a conversation. Left out, the store knows those made while it is open. It holds the last 50. */
  revisions?: readonly BoardRevision[];
  /** What the app gives all its boards — statuses, elements, data reads, presets, a skin. It is laid over the board as the store opens it,
   *  so a board made before has what the app gives now; the assistant uses it by name, and a change to it is refused but at the places it
   *  leaves `open`. The board that is saved holds a copy. Give `BoardView` the same `base`. */
  base?: BoardBase;
  /** The data the board can read: the adapters the host's viewer is given, each with what to call it. With them the tools list and sample
   *  the sources, a change is answered with the names it reads by that the data does not have, and the board's picture has its items. */
  sources?: readonly BoardSource[];
  /** Draws a board from the values the host can read — what its `picture` is when the host holds data for it (a snapshot of what its
   *  sources answer), so a part made per item of a list has its items. Left out, it is drawn from `sources`, and without them with no data. */
  pictureOf?: (board: Board) => Promise<ViewDocument>;
}

/**
 * One board the host keeps, offered to the board tools as a store: what an app that has no U-Board server hands an
 * assistant to draw a board in. Every change is checked as a server would check it before it is kept — a refused change
 * leaves the board as it was, with the issues at their paths — and answered with the new revision and advice. It holds
 * one board, so a tool needs none named. Given `sources`, the assistant can see what data there is and is told of a name the data does not
 * have; without them it lays a board out and checks it, and what the board reads is the business of whoever draws it with real data.
 * Nothing here needs Node.
 */
export class DocumentBoardStore implements BoardStore {
  readonly soleBoard = DOCUMENT_BOARD_ID;
  readonly base?: BoardBase;
  private document: Board;
  private revision: number;
  private updatedAt = new Date().toISOString();
  private readonly name: string;
  private readonly save: (document: Board, revision: BoardRevision) => Promise<void>;
  /** The revisions held, oldest first; the last is the board as it is. */
  private held: readonly BoardRevision[];
  readonly listSources?: StoreSources['listSources'];
  readonly resolve?: StoreSources['resolve'];
  private readonly pictureOf: ((board: Board) => Promise<ViewDocument>) | undefined;
  /** Changes go one after another: two arriving together never read the same revision. */
  private queue: Promise<unknown> = Promise.resolve();

  /** A board that passes the check a server applies before it stores one — throws with the issues otherwise. */
  constructor(given: Board, options: DocumentBoardOptions = {}) {
    if (options.base !== undefined) this.base = options.base;
    const document = this.laid(given);
    this.document = document;
    const { issues } = checkBoard(document);
    if (issues.length > 0) throw new Error(`the document is not a board:\n${describeIssues(issues)}`);
    this.name = options.name ?? DOCUMENT_BOARD_ID;
    this.revision = options.revision ?? 1;
    this.save = options.save ?? (async () => {});
    const { sources } = options;
    if (sources) Object.assign(this, storeSources(sources));
    this.pictureOf = options.pictureOf ?? (sources && (board => pictureOf(board, readerOf(sources.map(source => source.adapter)))));
    const past = (options.revisions ?? []).filter(kept => kept.revision < this.revision).sort((a, b) => a.revision - b.revision);
    // The board as it is may be among those handed over, with when and why it was made.
    const now = options.revisions?.find(kept => kept.revision === this.revision);
    this.held = [...past, { savedAt: this.updatedAt, ...now, revision: this.revision, document }].slice(-REVISION_LIMIT);
  }

  /** An empty board of `kind` — what a new board starts as. */
  static empty(kind: ViewKind = 'grid', options: DocumentBoardOptions = {}): DocumentBoardStore {
    return new DocumentBoardStore(emptyBoard(kind), options);
  }

  async getBoard(boardId: string): Promise<SavedBoard> {
    this.only(boardId);
    return {
      id: DOCUMENT_BOARD_ID,
      name: this.name,
      document: this.document,
      // What its viewers draw: with the data the host holds for it, else none to read.
      picture: this.pictureOf ? await this.pictureOf(this.document) : toViewDocument(this.document, NO_ITEMS),
      revision: this.revision,
      updatedAt: this.updatedAt,
    };
  }

  putDocument(boardId: string, document: unknown, revision?: number, reason?: string): Promise<Saved> {
    return this.change(boardId, revision, () => ({ candidate: this.laid(document as Board), refused: [], kept: keptAdvice(document, this.base) }), reason);
  }

  patchDocument(boardId: string, patch: unknown, revision?: number, reason?: string): Promise<Saved> {
    return this.change(boardId, revision, current => {
      const candidate = applyJsonPatch(current, patch as never);
      return { candidate, refused: baseIssues(candidate, this.base), kept: [] };
    }, reason);
  }

  async revisions(boardId: string): Promise<BoardRevision[]> {
    this.only(boardId);
    return [...this.held];
  }

  /** A board with what the app gives laid over it. */
  private laid(board: Board): Board {
    return this.base === undefined ? board : withBase(board, this.base);
  }

  /** One change: on the revision asked for, to a board that passes its check, kept by the host before it is answered. */
  private change(boardId: string, revision: number | undefined, next: (current: Board) => { candidate: unknown; refused: Finding[]; kept: Finding[] }, reason: string | undefined): Promise<Saved> {
    const run = this.queue.then(async (): Promise<Saved> => {
      this.only(boardId);
      if (revision !== undefined && revision !== this.revision) throw new UBoardApiError(412, { code: 'BOARD_CHANGED', revision: this.revision });
      const { candidate, refused, kept } = next(this.document);
      const { issues: wrong, advice } = checkBoard(candidate);
      const issues = [...refused, ...wrong];
      if (issues.length > 0) throw new UBoardApiError(400, { code: 'INVALID_DOCUMENT', issues: issues.slice(0, 50), message: 'the board is not valid — nothing was saved' });
      const before = { document: this.document, revision: this.revision, updatedAt: this.updatedAt, held: this.held };
      this.document = candidate as Board;
      this.revision += 1;
      this.updatedAt = new Date().toISOString();
      const made: BoardRevision = { revision: this.revision, savedAt: this.updatedAt, ...(reason !== undefined && { reason }), document: this.document };
      this.held = [...this.held, made].slice(-REVISION_LIMIT);
      try {
        await this.save(this.document, made);
      } catch (error) {
        Object.assign(this, before);
        throw error;
      }
      return { id: DOCUMENT_BOARD_ID, revision: this.revision, advice: [...kept, ...forBoard([...advice, ...(await classAdvice(this.document))], this.base)] };
    });
    this.queue = run.catch(() => {});
    return run;
  }

  private only(boardId: string): void {
    if (boardId !== DOCUMENT_BOARD_ID) throw new UBoardApiError(404, { code: 'NOT_FOUND', message: `this document holds one board, "${DOCUMENT_BOARD_ID}"` });
  }
}

/** The first ten issues of a refused board, one to a line, at their paths. */
export function describeIssues(issues: { path: string; message: string }[]): string {
  return `${issues.slice(0, 10).map(i => `  ${i.path} — ${i.message}`).join('\n')}${issues.length > 10 ? `\n  … and ${issues.length - 10} more` : ''}`;
}
