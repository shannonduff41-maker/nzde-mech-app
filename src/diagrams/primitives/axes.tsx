import { useDiagram } from '../diagram-context';
import { advance, direction } from '../geometry';
import { Arrowhead, arrowheadLength } from './arrowhead';
import { Label } from './label';

import type { Point } from '../geometry';

/** Draw positive Cartesian directions as dashed reference axes with italic tip labels. */
export function Axes({
  origin,
  xLength,
  yLength,
  originLabel = false,
}: {
  origin: Point;
  xLength: number;
  yLength: number;
  originLabel?: boolean;
}) {
  const { map, theme } = useDiagram();
  const start = map(origin);
  const axes = [
    { text: 'x', tip: map({ x: origin.x + xLength, y: origin.y }) },
    { text: 'y', tip: map({ x: origin.x, y: origin.y + yLength }) },
  ];
  return (
    <g>
      {axes.map(({ text, tip }) => {
        const vector = direction(start, tip);
        if (!vector) return null;
        const length = arrowheadLength(
          theme.stroke.medium,
          vector.length * 0.5,
        );
        const base = advance(tip, vector, -length);
        return (
          <g key={text}>
            <line
              x1={start.x}
              y1={start.y}
              x2={base.x}
              y2={base.y}
              stroke={theme.axis}
              strokeWidth={theme.stroke.medium}
              strokeDasharray={theme.dash.axis}
            />
            <Arrowhead
              tip={tip}
              direction={vector}
              length={length}
              fill={theme.axis}
            />
            <Label
              at={advance(tip, vector, theme.font.size * 0.7)}
              label={{ text }}
            />
          </g>
        );
      })}
      {originLabel && (
        <Label
          at={{ x: start.x - 9, y: start.y + 10 }}
          label={{ text: 'O', italic: false }}
        />
      )}
    </g>
  );
}
