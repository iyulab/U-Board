import { useEffect, useMemo, useState } from 'react';
import type { Adapter, QualityReason } from '../adapter.js';
import { placedIn, type ViewDocument } from '../view-document.js';
import type { Board } from '../board/types.js';
import { drawBoard, readerOf } from '../board/draw.js';
import { toViewDocument } from '../board/picture.js';
import { ViewerPage, type ViewerPageProps } from './ViewerPage.js';
import { PENDING_AGAIN_MS } from './useResolvedDocument.js';
import type { VariableChoice } from './use-triggers.js';
import { useLabels } from '../use-labels.js';
import { ABOVE_BOARD_STYLE } from './notice-style.js';

/** The host's values with the choices made on the board over them — but for a variable the host has given another value since. */
function withChoices(given: Record<string, string>, chosen: Readonly<Record<string, { value: string; over: string | undefined }>>): Record<string, string> {
  const held = Object.entries(chosen).filter(([name, { over }]) => given[name] === over);
  return { ...given, ...Object.fromEntries(held.map(([name, { value }]) => [name, value])) };
}

/** How long (ms) a list that lays the board out may take before the board is drawn without it. */
const DRAW_WAITING_AFTER_MS = 200;

/** What stands for the items of a list that has not answered. */
const UNKNOWN_ITEM = '…';

/** Never answers — what a part of an unknown item reads. */
const SILENT: Adapter = { id: 'u-board:waiting', resolve: () => new Promise<never>(() => {}) };

/** The board before a list that lays it out has answered: a part made per item stands once and waits, and the others read their own sources. */
function pictureWaiting(board: Board, variables: Record<string, string>): ViewDocument | undefined {
  try {
    const picture = toViewDocument(board, { variables, keysOf: () => [UNKNOWN_ITEM], rowsOf: () => [] });
    for (const { id, widget } of placedIn(picture)) {
      if (!id.includes(UNKNOWN_ITEM)) continue;
      widget.bindings = Object.fromEntries(Object.entries({ waiting: { ref: null }, ...widget.bindings }).map(([path, binding]) => [path, { ...binding, adapter: SILENT.id }]));
    }
    return picture;
  } catch {
    // Not a board: the draw says why.
    return undefined;
  }
}

export interface BoardViewProps extends Omit<ViewerPageProps, 'document' | 'onVariable'> {
  /** The board to show, drawn from its picture, made here with `adapters`: a grid laying out a part per item of a list reads which items the
   *  list has when the board opens. A list that gives no answer then is said above the board and, with `pollIntervalMs`, asked for again — within seconds, with or without it, while its source is still being read. Pass the same object until the board changes: each new one is drawn again,
   *  the one before it on screen until then — give another board another `key`, so that it does not stand in for it. Until its first values come, a board shows its parts waiting in their places.
   *  `adapters` (see `ViewerPageProps`) is read the same way: another array reads again, the same one does not. */
  board: Board;
  /** The values the board's variables take, by name — what the host chose: a line, a day, a shift. A value that is not one of a variable's options (or not of its
   *  kind) is read as its default; a name the board does not declare is ignored. The board is drawn again whenever a value changes; an unchanged set, in
   *  a new object, draws nothing again. A click on a part that chooses a value (`set-variable`) is drawn at once, over what is given here, until the
   *  host gives that variable another value. */
  variables?: Readonly<Record<string, string>>;
  /** Called when a click on a part chose a value for one of the board's variables — already drawn. For a host that keeps the
   *  choice: in its address, or for what it shows beside the board. */
  onVariable?: (choice: VariableChoice) => void;
}

/**
 * A board drawn in the application that hosts it — its data read through the host's own adapters, with no U-Board
 * server. What the server draws for a share link, `ViewerPage` draws as given.
 */
export function BoardView({ board, adapters, variables, onVariable, ...rest }: BoardViewProps) {
  const [drawn, setDrawn] = useState<{ board: Board; picture?: ViewDocument; unread?: Record<string, QualityReason | undefined>; error?: string } | null>(null);
  const read = useMemo(() => readerOf(adapters), [adapters]);
  // The values, by what they say: a host that writes `variables={{ day }}` makes a new object every render.
  const asked = JSON.stringify(variables ?? {});
  // What clicks on the board chose, each with what the host had given that variable then: a choice holds until the host gives another value.
  const [chosen, setChosen] = useState<{ board: Board; values: Record<string, { value: string; over: string | undefined }> }>({ board, values: {} });
  const wanted = JSON.stringify(withChoices(JSON.parse(asked) as Record<string, string>, chosen.board === board ? chosen.values : {}));
  const given = useMemo(() => JSON.parse(wanted) as Record<string, string>, [wanted]);
  const choose = (choice: VariableChoice) => {
    const { variable, value } = choice;
    setChosen(now => ({ board, values: { ...(now.board === board ? now.values : {}), [variable]: { value, over: variables?.[variable] } } }));
    onVariable?.(choice);
  };
  const { pollIntervalMs } = rest;
  useEffect(() => {
    let current = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    const draw = (before?: string): Promise<void> => drawBoard(board, read, { variables: given }).then(
      ({ picture, unread }) => {
        if (!current) return;
        // While the same lists give no answer the board on screen stays: a picture made again would be the same one, read from the start.
        const waiting = JSON.stringify(Object.entries(unread));
        if (waiting !== before) setDrawn({ board, picture, unread });
        const reading = Object.values(unread).includes('pending');
        const after = reading ? Math.min(PENDING_AGAIN_MS, pollIntervalMs ?? PENDING_AGAIN_MS) : pollIntervalMs;
        if (Object.keys(unread).length > 0 && after) again = setTimeout(() => void draw(waiting), after);
      },
      (e: unknown) => { if (current) setDrawn({ board, error: e instanceof Error ? e.message : String(e) }); }
    );
    void draw();
    return () => {
      current = false;
      clearTimeout(again);
    };
  }, [board, read, given, pollIntervalMs]);
  const { brief } = useLabels(rest.labels).qualityText;

  const drawnOnce = drawn?.picture !== undefined;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (drawnOnce) return;
    const timer = setTimeout(() => setLate(true), DRAW_WAITING_AFTER_MS);
    return () => clearTimeout(timer);
  }, [drawnOnce]);
  const waiting = useMemo(() => (drawnOnce || !late ? undefined : { picture: pictureWaiting(board, given), adapters: [...adapters, SILENT] }), [drawnOnce, late, board, given, adapters]);

  if (drawn?.board === board && drawn.picture === undefined) return <p role="alert">{drawn.error}</p>;
  const picture = drawn?.picture ?? waiting?.picture;
  if (picture === undefined) return null;
  // Parts made per item of a list that gave no answer are not there to say so themselves.
  const missing = [...new Set(Object.values(drawn?.unread ?? {}).map(reason => (reason && brief.reason[reason]) ?? brief.quality.disconnected))].filter(Boolean);
  return (
    <>
      {missing.length > 0 && <p role="status" data-unread={Object.keys(drawn!.unread!).join(' ')} style={ABOVE_BOARD_STYLE}>{missing.join(' · ')}</p>}
      <ViewerPage document={picture} adapters={waiting?.adapters ?? adapters} {...rest} onVariable={choose} />
    </>
  );
}
