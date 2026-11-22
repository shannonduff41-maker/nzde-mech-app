import { useDiagram } from '../diagram-context';
import { arcPath, direction, onCircle } from '../geometry';
import { Arrowhead, arrowheadLength } from './arrowhead';
import { Label } from './label';

import type { Point } from '../geometry';
import type { LabelContent } from './label';

/** Draw a red moment arrow. Positive sweeps in degrees are anticlockwise. */
export function MomentArrow({
  centre,
  radius,
  start,
  sweep,
  label = { text: 'M' },
}: {
  centre: Point;
  radius: number;
  start: number;
  sweep: number;
  label?: LabelContent;
}) {
  const { map, scale, theme } = useDiagram();
  const origin = map(centre);
  const r = radius * scale;
  const angle = Math.sign(sweep) * Math.min(360, Math.abs(sweep));
  if (r <= 0 || angle === 0) return null;
  const tip = onCircle(origin, r, start + angle);
  const length = arrowheadLength(
    theme.stroke.heavy,
    r * Math.min(0.5, (Math.abs(angle) * Math.PI) / 360),
  );
  const headAngle = (2 * Math.asin(length / (2 * r)) * 180) / Math.PI;
  const shaftSweep = angle - Math.sign(angle) * headAngle;
  const base = onCircle(origin, r, start + shaftSweep);
  const headDirection = direction(base, tip);
  if (!headDirection) return null;

  return (
    <g>
      <path
        d={arcPath(origin, r, start, shaftSweep)}
        fill={theme.noPaint}
        stroke={theme.force}
        strokeWidth={theme.stroke.heavy}
      />
      <Arrowhead
        tip={tip}
        direction={headDirection}
        length={length}
        fill={theme.force}
      />
      <Label
        at={onCircle(origin, r + theme.font.size, start + angle / 2)}
        label={label}
      />
    </g>
  );
}
