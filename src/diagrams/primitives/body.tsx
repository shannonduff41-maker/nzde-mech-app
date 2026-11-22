import { useDiagram } from '../diagram-context';

import type { Bounds } from '../geometry';

/** Draw an idealised body from a world rectangle with a lower-left origin. */
export function Body({
  bounds,
  outlineOnly = false,
}: {
  bounds: Bounds;
  outlineOnly?: boolean;
}) {
  const { map, scale, theme } = useDiagram();
  const topLeft = map({ x: bounds.x, y: bounds.y + bounds.height });
  return (
    <rect
      x={topLeft.x}
      y={topLeft.y}
      width={bounds.width * scale}
      height={bounds.height * scale}
      fill={outlineOnly ? theme.noPaint : theme.bodyFill}
      stroke={theme.ink}
      strokeWidth={theme.stroke.medium}
    />
  );
}
