import { useDiagram } from '../diagram-context';
import { arcPath, onCircle } from '../geometry';
import { Label } from './label';

import type { Point } from '../geometry';
import type { LabelContent } from './label';

/** Mark the signed angle between two rays with a thin circular arc. Angles are in degrees. */
export function AngleArc({
  centre,
  radius,
  start,
  sweep,
  label,
}: {
  centre: Point;
  radius: number;
  start: number;
  sweep: number;
  label: LabelContent;
}) {
  const { map, scale, theme } = useDiagram();
  const point = map(centre);
  const r = radius * scale;
  const angle = Math.sign(sweep) * Math.min(360, Math.abs(sweep));
  if (r <= 0 || angle === 0) return null;
  return (
    <g>
      <path
        d={arcPath(point, r, start, angle)}
        stroke={theme.axis}
        strokeWidth={theme.stroke.thin}
        fill={theme.noPaint}
      />
      <Label
        at={onCircle(point, r + theme.font.size, start + angle / 2)}
        label={label}
      />
    </g>
  );
}
