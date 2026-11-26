import { useDiagram } from '../diagram-context';

import type { Point } from '../geometry';

/** Draw a plain label using the diagram's SVG font and variable style. */
export function SvgLabel({
  at,
  text,
  italic,
}: {
  at: Point;
  text: string;
  italic?: boolean;
}) {
  const { theme } = useDiagram();
  const variable =
    italic ?? (/^\p{L}$/u.test(text) && theme.font.italicVariables);
  return (
    <text
      x={at.x}
      y={at.y}
      textAnchor="middle"
      dominantBaseline="central"
      fontStyle={variable ? 'italic' : 'normal'}
    >
      {text}
    </text>
  );
}
