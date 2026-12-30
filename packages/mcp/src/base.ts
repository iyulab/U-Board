import { baseNames, differsFromBase, getByPointer, isOfBase, type Board, type BoardBase } from '@iyulab/u-board/domain';

/** The parts of an element that draw it: what a board uses it by is its name and its props. */
const DRAWING = ['template', 'style', 'script', 'resources'];

const holds = (board: unknown, pointer: string): boolean => {
  try {
    return getByPointer(board, pointer) !== undefined;
  } catch {
    return false;
  }
};

/** What a change to a board does to what is the app's, each refused at its path: another value, or none. */
export function baseIssues(candidate: unknown, base: BoardBase | undefined): Array<{ path: string; message: string }> {
  if (base === undefined) return [];
  const gone = baseNames(base).filter(at => !holds(candidate, at));
  return [
    ...differsFromBase(candidate as Board, base).map(path => ({ path, message: `this is the app's, the same on all its boards — use it as it is, or add your own under another name${openIn(base, path)}` })),
    ...gone.map(path => ({ path, message: `this is the app's and stays on the board — leave it there; to add beside it, add "${path.slice(0, path.lastIndexOf('/'))}/<name>"` })),
  ];
}

/** Where in an app's place a board may say its own, in the words of a refusal. */
function openIn(base: BoardBase, path: string): string {
  const open = (base.open ?? []).filter(at => at.startsWith(`${path}/`));
  return open.length === 0 ? '' : ` (a board may set ${open.join(', ')})`;
}

/** What is said where a whole board was written with something else at the app's places: the app's was kept. */
export function keptAdvice(candidate: unknown, base: BoardBase | undefined): Array<{ path: string; message: string }> {
  return base === undefined ? [] : differsFromBase(candidate as Board, base).map(path => ({ path, message: "this is the app's — it was kept as the app has it" }));
}

/** Advice without what is about the app's own things: a board cannot act on it. */
export const forBoard = <A extends { path?: string }>(advice: A[], base: BoardBase | undefined): A[] =>
  (base === undefined ? advice : advice.filter(({ path }) => path === undefined || !isOfBase(base, path)));

/** A whole board as a writer reads it: the app's elements without what draws them, and which places are the app's. */
export function readWithBase(document: Board, base: BoardBase | undefined): { document: Board; app?: { names: string[]; open?: readonly string[]; note: string } } {
  if (base === undefined || baseNames(base).length === 0) return { document };
  const elements = document.elements && Object.fromEntries(Object.entries(document.elements).map(([name, element]) =>
    [name, Object.hasOwn(base.elements ?? {}, name) ? Object.fromEntries(Object.entries(element).filter(([key]) => !DRAWING.includes(key))) : element]));
  return {
    document: { ...document, ...(elements && { elements: elements as Board['elements'] }) },
    app: {
      names: baseNames(base),
      ...(base.open && base.open.length > 0 && { open: base.open }),
      note: "`names` are the app's, the same on all its boards: use them by name, a change to them is refused. Its elements are given without their markup.",
    },
  };
}
