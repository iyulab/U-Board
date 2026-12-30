import type {
  BoardSummary,
  Catalog,
  NewSource,
  ResolveRef,
  Resolved,
  Saved,
  SavedBoard,
  SourceSummary,
  TokenInfo,
} from './client.js';
import type { BoardBase } from '@iyulab/u-board/domain';
import type { ViewKind } from '@iyulab/u-board/picture';
import type { BoardRevision } from './history.js';
import type { StoreSources } from './sources.js';

/**
 * Where the boards an assistant works on are kept — what the board tools need to read a board and change it. A U-Board
 * server keeps them (`UBoardClient`, over HTTP); so can a document on its own, with no server. Each answers as the
 * server does: a board with its revision and the picture its viewers draw, a change answered with the new revision
 * and advice, a change refused with the issues at their paths.
 */
export interface BoardStore {
  /** The id of the one board a store holds, when it holds only one: a tool then needs no board named. */
  readonly soleBoard?: string;
  /** What the app gives all its boards, when it gives anything: the tools say which names those are, and a change to them is refused. */
  readonly base?: BoardBase;
  getBoard(boardId: string): Promise<SavedBoard>;
  /** Replaces a board's document — on `revision` when given (a store refuses a save made since). `reason` is kept with the revision by a
   *  store that holds them. */
  putDocument(boardId: string, document: unknown, revision?: number, reason?: string): Promise<Saved>;
  /** Changes part of a board's document with a JSON Patch — on `revision` when given; `reason` as `putDocument` takes it. */
  patchDocument(boardId: string, patch: unknown, revision?: number, reason?: string): Promise<Saved>;
  /** The revisions the store still holds, oldest first; the last is the board as it is. A store that has this is offered the tools that say
   *  what changed and go back. */
  revisions?(boardId: string): Promise<BoardRevision[]>;
  /** The data sources a board here can read. A store that has this and `resolve` is offered the tools that list and sample them. */
  listSources?(): Promise<SourceSummary[]>;
  /** Reads a request from one of them. */
  resolve?(sourceId: string, ref: ResolveRef): Promise<Resolved>;
}

/**
 * A store that is a whole workspace on a server: the boards it lists, makes, renames and deletes, what each shows
 * now, and the data sources the boards read through. The tools about these are offered only with a store of this kind.
 */
export interface WorkspaceStore extends BoardStore {
  tokenInfo(): Promise<TokenInfo>;
  listBoards(): Promise<BoardSummary[]>;
  createBoard(name: string, kind: ViewKind): Promise<{ id: string; revision: number }>;
  deleteBoard(boardId: string): Promise<void>;
  renameBoard(boardId: string, name: string): Promise<Saved & { name: string }>;
  getBoardState(boardId: string): Promise<unknown>;
  listSources(): Promise<SourceSummary[]>;
  createSource(input: NewSource): Promise<SourceSummary>;
  getCatalog(sourceId: string, query?: { entry?: string; offset?: number; limit?: number }): Promise<Catalog>;
  resolve(sourceId: string, ref: ResolveRef): Promise<Resolved>;
}

/** The data sources of `store`, when it has any to read through. */
export function sourcesOf(store: BoardStore): StoreSources | undefined {
  return store.listSources && store.resolve ? (store as StoreSources) : undefined;
}

/** Whether `store` is a whole workspace on a server, which offers the tools about boards' lists and data sources. */
export function isWorkspaceStore(store: BoardStore): store is WorkspaceStore {
  return typeof (store as Partial<WorkspaceStore>).listBoards === 'function';
}
