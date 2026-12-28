/** Marks the box of a canvas cell that scrolls. */
export const CELL_SCROLLER = 'data-ub-cell-scroll';

/**
 * Scrolls a canvas cell just enough to show `element`, drawn on its canvas — nothing in a cell that is not scrolled, and nothing for
 * what stays in place. The canvas is moved by its transform, which follows the scroll position: a scroll the browser made of the
 * view itself, to show what took the focus, is undone first.
 */
export function revealInCell(element: Element): void {
  const scroller = element.closest<HTMLElement>(`[${CELL_SCROLLER}]`);
  if (!scroller) return;
  for (let box = (element.closest('[data-node-id]') ?? element).parentElement; box && box !== scroller; box = box.parentElement) {
    if (box.scrollTop !== 0) box.scrollTop = 0;
    if (box.scrollLeft !== 0) box.scrollLeft = 0;
  }
  const at = element.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  const move = (start: number, end: number, from: number, room: number) => (start < from ? start - from : end > from + room ? Math.min(end - from - room, start - from) : 0);
  if (scroller.getAttribute(CELL_SCROLLER) === 'y') scroller.scrollTop += move(at.top, at.bottom, view.top, scroller.clientHeight);
  else scroller.scrollLeft += move(at.left, at.right, view.left, scroller.clientWidth);
}
