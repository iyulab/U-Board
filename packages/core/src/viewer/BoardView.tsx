import { useEffect, useMemo, useState } from 'react';
import type { QualityReason } from '../adapter.js';
import type { ViewDocument } from '../view-document.js';
import type { Board } from '../board/types.js';
import { drawBoard, readerOf } from '../board/draw.js';
import { ViewerPage, type ViewerPageProps } from './ViewerPage.js';
import type { VariableChoice } from './use-triggers.js';
import { useLabels } from '../use-labels.js';
import { ABOVE_BOARD_STYLE } from './notice-style.js';

/** The host's values with the choices made on the board over them — but for a variable the host has given another value since. */
function withChoices(given: Record<string, string>, chosen: Readonly<Record<string, { value: string; over: string | undefined }>>): Record<string, string> {
  const held = Object.entries(chosen).filter(([name, { over }]) => given[name] === over);
  return { ...given, ...Object.fromEntries(held.map(([name, { value }]) => [name, value])) };
}

export interface BoardViewProps extends Omit<ViewerPageProps, 'document' | 'onVariable'> {
  /** The board to show, drawn from its picture, made here with `adapters`: a grid laying out a part per item of a list reads which items the
   *  list has when the board opens. A list that gives no answer then is said above the board and, with `pollIntervalMs`, asked for again. Pass the same object until the board changes: each new one is drawn again.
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
        if (Object.keys(unread).length > 0 && pollIntervalMs) again = setTimeout(() => void draw(waiting), pollIntervalMs);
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

  if (drawn?.board !== board) return null;
  if (drawn.picture === undefined) return <p role="alert">{drawn.error}</p>;
  // Parts made per item of a list that gave no answer are not there to say so themselves.
  const missing = [...new Set(Object.values(drawn.unread ?? {}).map(reason => (reason && brief.reason[reason]) ?? brief.quality.disconnected))].filter(Boolean);
  return (
    <>
      {missing.length > 0 && <p role="status" data-unread={Object.keys(drawn.unread!).join(' ')} style={ABOVE_BOARD_STYLE}>{missing.join(' · ')}</p>}
      <ViewerPage document={drawn.picture} adapters={adapters} {...rest} onVariable={choose} />
    </>
  );
}
