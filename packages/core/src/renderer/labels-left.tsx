import type { CSSProperties } from 'react';
import type { UBoardLabels } from '../labels.js';
import type { LabelsLeft } from './marker-labels.js';

const LINE_STYLE: CSSProperties = { margin: 0, padding: '4px 8px', fontSize: '0.75rem', color: 'var(--ub-text-muted, #5b6b70)' };

/** The line that says how many markers of a canvas had no room for their words (`placeMarkerLabels`) — nothing when all had. */
export function LabelsLeftLine({ left, labels, style }: { left: LabelsLeft; labels: Pick<UBoardLabels, 'labelsLeftOut' | 'labelsNameOnly'>; style?: CSSProperties }) {
  if (left.points === 0 && left.names === 0) return null;
  const said = [
    ...(left.points > 0 ? [labels.labelsLeftOut.replace('{count}', String(left.points))] : []),
    ...(left.names > 0 ? [labels.labelsNameOnly.replace('{count}', String(left.names))] : []),
  ];
  return <p className="ub-labels-left" data-points={left.points} data-names={left.names} style={{ ...LINE_STYLE, ...style }}>{said.join(' · ')}</p>;
}
