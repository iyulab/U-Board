import type { Board } from '@iyulab/u-board/domain';
import type { ViewDocument } from '@iyulab/u-board/picture';
import { placedParts } from './look-parts.js';

/** What a board's picture left out that no check could see: items a canvas places by their fields that fell off it, and data a
 *  part is made per item of whose answer is no list. Both read as problems of the report — a part declared and not drawn is the
 *  kind of fault a picture with `problems: []` must not hide. */
export function placementProblems(unplaced: Record<string, number> | undefined, notLists: readonly string[] | undefined, frames?: Record<string, readonly number[]>): Array<{ path: string; message: string }> {
  return [
    // Items placed by their fields that were left out: no number in a field, or outside the frame.
    ...Object.entries(unplaced ?? {}).map(([part, count]) => ({
      path: `/parts/${part}`,
      message: `${count} item${count === 1 ? '' : 's'} of "${part}" ${count === 1 ? 'is' : 'are'} not drawn: no number in the fields its place names, or outside its frame${frames?.[part] ? `. "frame" is the values of those fields at the canvas's left, top, right and bottom edges, not a box on the canvas: "frame": ${JSON.stringify(frames[part])} places them all` : ' — check "at" and "frame"'}`,
    })),
    // An answer keyed by names ({ "g1": {…} }) is no list: a part made per item of it makes none.
    ...(notLists ?? []).map(data => ({
      path: `/data/${data.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      message: `"${data}" is read as an object keyed by names, not a list, so a part made per item of it ("each") makes none — read its members as the items: "members": true (or { "value": "<field>" } when they are plain values), with "key" the field their names go in`,
    })),
  ];
}

/** How many of the board's parts are made per item of a list that gave no answer (`unread`) and so have nothing on the picture: a
 *  page that is asked how current its parts are cannot count them. One whose items are placed by key is drawn all the same — as
 *  disconnected — and is not among these. */
export function undrawnParts(board: Pick<Board, 'parts'>, unread: readonly string[], picture: ViewDocument): number {
  if (unread.length === 0) return 0;
  const drawn = placedParts(picture).map(({ id }) => id);
  return Object.entries(board.parts ?? {}).filter(([id, part]) => part.each !== undefined && unread.includes(part.each) && !drawn.some(d => d.startsWith(`${id}/`))).length;
}

/** A picture with nothing in it — a board whose parts are none, or none placed: the photograph is blank paper, and a blank paper
 *  has no part that could be wrong, so the report would read as «nothing wrong» over it. */
export function emptyProblems(picture: ViewDocument): Array<{ path: string; message: string }> {
  const drawn = picture.kind === 'grid' ? picture.items.length : picture.nodes.length + (picture.decorations?.length ?? 0);
  return drawn > 0 ? [] : [{ path: '/parts', message: 'nothing is drawn — the board has no part on its layout; add the parts the request asks for to "/parts" and place them in "/layout"' }];
}
