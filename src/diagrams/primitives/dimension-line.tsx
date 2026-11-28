import { useDiagram } from '../diagram-context';
import { advance, direction } from '../geometry';
import { Arrowhead, arrowheadLength } from './arrowhead';
import { labelSize } from './label-metrics';
import { SvgLabel } from './svg-label';

import type { Point } from '../geometry';
import type { LabelContent } from './label-metrics';
import type { ReactNode } from 'react';

/** Mark a length with witness lines. A positive world-unit offset lies to the left of from → to. */
export function DimensionLine({
  from,
  to,
  offset,
  label,
  renderLabel,
}: {
  from: Point;
  to: Point;
  offset: number;
  label: LabelContent;
  renderLabel?: (at: Point, label: LabelContent) => ReactNode;
}) {
  const { map, scale, theme } = useDiagram();
  const start = map(from);
  const end = map(to);
  const vector = direction(start, end);
  if (!vector || offset === 0) return null;
  const side = Math.sign(offset);
  const normal = { x: vector.y * side, y: -vector.x * side };
  const distance = Math.abs(offset) * scale;
  const a = advance(start, normal, distance);
  const b = advance(end, normal, distance);
  const stroke = { stroke: theme.axis, strokeWidth: theme.stroke.thin };
  const length = arrowheadLength(theme.stroke.thin);
  const outside = vector.length < 3 * length;
  const towardEnd = outside ? vector : { x: -vector.x, y: -vector.y };
  const towardStart = { x: -towardEnd.x, y: -towardEnd.y };
  const aLine = advance(a, vector, outside ? -length * 1.7 : length);
  const bLine = advance(b, vector, outside ? length * 1.7 : -length);
  const centre = advance(a, vector, vector.length / 2);
  const { width, height } = labelSize(label, theme.font.size);
  const labelOffset =
    (Math.abs(normal.x) * width + Math.abs(normal.y) * height) / 2 + 4;

  const labelAt = advance(centre, normal, labelOffset);

  return (
    <g>
      {[start, end].map((point, index) => {
        const near = advance(point, normal, Math.min(3, distance / 2));
        const far = advance(point, normal, distance + 5);
        return (
          <line
            key={index}
            x1={near.x}
            y1={near.y}
            x2={far.x}
            y2={far.y}
            {...stroke}
          />
        );
      })}
      <line x1={aLine.x} y1={aLine.y} x2={bLine.x} y2={bLine.y} {...stroke} />
      <Arrowhead
        tip={a}
        direction={towardEnd}
        length={length}
        fill={theme.axis}
      />
      <Arrowhead
        tip={b}
        direction={towardStart}
        length={length}
        fill={theme.axis}
      />
      {renderLabel ? (
        renderLabel(labelAt, label)
      ) : (
        <SvgLabel at={labelAt} text={label.text} />
      )}
    </g>
  );
}
