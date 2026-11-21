import { advance, coordinates } from '../geometry';

import type { Point } from '../geometry';

/** Size the filled head in proportion to its shaft, constrained by the available shaft length. */
export function arrowheadLength(strokeWidth: number, maxLength = Infinity) {
  return Math.min(strokeWidth * 3 * 2.2, maxLength);
}

export function Arrowhead({
  tip,
  direction,
  length,
  fill,
}: {
  tip: Point;
  direction: Point;
  length: number;
  fill: string;
}) {
  const base = advance(tip, direction, -length);
  const normal = { x: -direction.y, y: direction.x };
  const halfWidth = length / (2 * 2.2);
  const points = [
    tip,
    advance(base, normal, halfWidth),
    advance(base, normal, -halfWidth),
  ];
  return <polygon points={points.map(coordinates).join(' ')} fill={fill} />;
}
