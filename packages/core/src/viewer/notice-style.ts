import type { CSSProperties } from 'react';

/** A board that has stopped updating says so in the warning colors — with or without the stylesheet. */
export const NOT_UPDATING_STYLE: CSSProperties = {
  padding: '2px 8px',
  borderRadius: 4,
  background: 'var(--_ub-warning-bg, var(--ub-warning-bg, #fef3c7))',
  color: 'var(--_ub-warning, var(--ub-warning, #92400e))',
  fontWeight: 600,
};

/** The notice above the board: outside the frame the stylesheet gives its typeface to, so it names its own. */
export const ABOVE_BOARD_STYLE: CSSProperties = {
  ...NOT_UPDATING_STYLE,
  margin: 0,
  fontFamily: "var(--ub-font-sans, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif)",
  fontSize: '0.8125rem',
};
