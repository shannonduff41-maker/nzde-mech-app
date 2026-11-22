import { useDiagram } from '../diagram-context';
import { coordinates } from '../geometry';

import type { Point } from '../geometry';
import type { DiagramTheme } from '../theme';

interface WorldPathProps {
  points: readonly Point[];
  closed?: boolean;
  fill?: string;
  weight?: keyof DiagramTheme['stroke'];
  dash?: keyof DiagramTheme['dash'];
}

/** Draw a polygon or connected linework in world coordinates. */
export function WorldPath({
  points,
  closed = false,
  fill,
  weight = 'medium',
  dash,
}: WorldPathProps) {
  const { map, theme } = useDiagram();
  const Tag = closed ? 'polygon' : 'polyline';
  return (
    <Tag
      points={points.map((point) => coordinates(map(point))).join(' ')}
      fill={fill ?? theme.noPaint}
      stroke={theme.ink}
      strokeWidth={theme.stroke[weight]}
      strokeDasharray={dash && theme.dash[dash]}
    />
  );
}
