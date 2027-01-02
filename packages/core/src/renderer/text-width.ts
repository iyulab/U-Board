let context: CanvasRenderingContext2D | null | undefined;

/** How wide a text is drawn in a CSS `font` (`"700 12px system-ui, sans-serif"`) — in the font itself, for a bold face is wider than the plain one by as
 *  much as each font pleases. `size` is what an estimate goes by where there is no canvas to ask (a server, a test). */
export function textWidth(text: string, font: string, size: number): number {
  if (context === undefined) context = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!context) return text.length * size * 0.6;
  context.font = font;
  return context.measureText(text).width;
}
