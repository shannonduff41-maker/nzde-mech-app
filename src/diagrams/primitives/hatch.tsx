import { useId } from 'react';

import { useDiagram } from '../diagram-context';
import { HatchPattern } from './hatch-pattern';

import type { Bounds } from '../geometry';

/** Fill a bounded region with clipped 45° hatch strokes. Spacing is in viewBox units. */
export function Hatch({
  bounds,
  spacing = 5,
}: {
  bounds: Bounds;
  spacing?: number;
}) {
  const { map, scale } = useDiagram();
  const id = useId();
  const topLeft = map({ x: bounds.x, y: bounds.y + bounds.height });
  return (
    <g>
      <HatchPattern id={id} spacing={spacing} />
      <rect
        x={topLeft.x}
        y={topLeft.y}
        width={bounds.width * scale}
        height={bounds.height * scale}
        fill={`url(#${id})`}
      />
    </g>
  );
}
