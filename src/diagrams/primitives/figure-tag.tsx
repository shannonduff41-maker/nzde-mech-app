import { useDiagram } from '../diagram-context';

import type { Point } from '../geometry';

/** Draw a numbered figure tag from a lower-left world anchor. */
export function FigureTag({ at, number }: { at: Point; number: string }) {
  const { map, theme } = useDiagram();
  const { x, y } = map(at);
  const text = `FIGURE ${number}`;
  const width = text.length * 8 + 16;
  return (
    <g>
      <rect
        x={x}
        y={y - 26}
        width={width}
        height={26}
        rx={3}
        fill={theme.figureTag}
        stroke={theme.onFigureTag}
        strokeWidth={theme.stroke.thin}
      />
      <text
        x={x + width / 2}
        y={y - 13}
        fill={theme.onFigureTag}
        textAnchor="middle"
        fontWeight={700}
        dominantBaseline="central"
      >
        {text}
      </text>
    </g>
  );
}
