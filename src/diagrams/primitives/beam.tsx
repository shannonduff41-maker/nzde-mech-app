import { useDiagram } from '../diagram-context';
import { direction } from '../geometry';

import type { Point } from '../geometry';

/** Draw a beam between its end centrelines with an optional world-unit depth. */
export function Beam({
  from,
  to,
  depth = Math.hypot(to.x - from.x, to.y - from.y) / 12,
  outlineOnly = false,
}: {
  from: Point;
  to: Point;
  depth?: number;
  outlineOnly?: boolean;
}) {
  const { map, scale, theme } = useDiagram();
  const start = map(from);
  const vector = direction(start, map(to));
  if (!vector) return null;
  const angle = (Math.atan2(vector.y, vector.x) * 180) / Math.PI;
  return (
    <rect
      x={0}
      y={(-depth * scale) / 2}
      width={vector.length}
      height={depth * scale}
      transform={`translate(${String(start.x)} ${String(start.y)}) rotate(${String(angle)})`}
      fill={outlineOnly ? theme.noPaint : theme.bodyFill}
      stroke={theme.ink}
      strokeWidth={theme.stroke.medium}
    />
  );
}
