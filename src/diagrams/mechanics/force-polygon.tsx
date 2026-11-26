import { Diagram } from '../diagram';
import { Line, WorldLabel, valueText } from '../drawing';
import { ForceSet } from '../force-set';

import type { DiagramMode } from '../theme';

interface Vector {
  x: number;
  y: number;
  label: string;
}

/** Add vectors in newtons head to tail at a common scale, with a matching scale bar. */
export function ForcePolygon({
  vectors,
  scaleInterval,
  mode = 'light',
}: {
  vectors: readonly Vector[];
  scaleInterval?: number;
  mode?: DiagramMode;
}) {
  const origin = { x: 0, y: 0 };
  let end = origin;
  const vertices = [origin];
  const arrows = [];
  for (const { x, y, label } of vectors) {
    const from = end;
    end = { x: from.x + x, y: from.y + y };
    vertices.push(end);
    arrows.push({ from, to: end, text: label });
  }
  const left = Math.min(...vertices.map(({ x }) => x));
  const right = Math.max(...vertices.map(({ x }) => x));
  const bottom = Math.min(...vertices.map(({ y }) => y));
  const top = Math.max(...vertices.map(({ y }) => y));
  const span = Math.max(right - left, top - bottom) || 1;
  const power = 10 ** Math.floor(Math.log10(span / 4));
  const interval =
    scaleInterval ??
    Math.max(...[1, 2, 5].map((n) => n * power).filter((n) => n <= span / 4));
  const peak = Math.max(right, left + 2 * interval);
  const barY = bottom - span * 0.24;
  const tick = span * 0.022;
  const resultant = Math.hypot(end.x, end.y);
  const direction = ((Math.atan2(end.y, end.x) * 180) / Math.PI + 360) % 360;
  return (
    <Diagram
      title="Scaled force polygon"
      description={`Head-to-tail forces drawn to scale. Positive x points right, positive y points up. ${vectors.map(({ x, y, label }) => `${label} has components (${valueText(x)}, ${valueText(y)}) N.`).join(' ')} ${resultant ? `The dashed resultant is ${valueText(resultant)} N at ${valueText(direction)}° anticlockwise from positive x.` : 'The polygon closes and the resultant is zero.'} Each scale-bar interval is ${valueText(interval)} N.`}
      world={{
        x: left,
        y: barY - span * 0.13,
        width: peak - left,
        height: top - barY + span * 0.15,
      }}
      height={380}
      padding={37}
      mode={mode}
    >
      <ForceSet
        arrows={[
          ...arrows,
          { from: origin, to: end, text: 'R', dashed: true, side: -1 },
        ]}
        monochrome
      />
      <Line
        from={{ x: left, y: barY }}
        to={{ x: left + 2 * interval, y: barY }}
      />
      {[0, 1, 2].map((index) => {
        const x = left + index * interval;
        return (
          <g key={index}>
            <Line from={{ x, y: barY - tick }} to={{ x, y: barY + tick }} />
            <WorldLabel
              at={{ x, y: barY }}
              dy={18}
              text={`${valueText(index * interval)}${index === 2 ? ' N' : ''}`}
            />
          </g>
        );
      })}
    </Diagram>
  );
}
