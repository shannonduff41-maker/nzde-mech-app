import { collisionVelocities } from '../../engine/mechanics';
import { Diagram } from '../diagram';
import { Line, WorldLabel, valueText } from '../drawing';
import { ForceSet } from '../force-set';
import { Body } from '../primitives/body';

import type { MovingMass } from '../../engine/mechanics';
import type { DiagramMode } from '../theme';

/** Compare velocities just before and just after a one-dimensional collision, in m/s. */
export function Collision({
  a,
  b,
  restitution,
  mode = 'light',
}: {
  a: MovingMass;
  b: MovingMass;
  restitution: number;
  mode?: DiagramMode;
}) {
  const { a: finalA, b: finalB } = collisionVelocities(a, b, restitution);
  const stick = restitution === 0;
  const scale =
    2.25 /
    Math.max(
      1,
      Math.abs(a.velocity),
      Math.abs(b.velocity),
      Math.abs(finalA),
      Math.abs(finalB),
    );
  const blocks = [
    { x: -2.4, y: 1, label: 'A', velocity: a.velocity },
    { x: 2.4, y: 1, label: 'B', velocity: b.velocity },
    ...(stick
      ? [{ x: 0, y: -1.6, label: 'A + B', velocity: finalA }]
      : [
          { x: -2.4, y: -1.6, label: 'A', velocity: finalA },
          { x: 2.4, y: -1.6, label: 'B', velocity: finalB },
        ]),
  ];
  return (
    <Diagram
      title="One-dimensional collision"
      description={`A has mass ${valueText(a.mass)} kg and B has mass ${valueText(b.mass)} kg. Positive velocity is rightwards and the external impulse is negligible. Before impact A moves at ${valueText(a.velocity)} m/s and B at ${valueText(b.velocity)} m/s. ${stick ? `They stick and move together at ${valueText(finalA)} m/s.` : `With coefficient of restitution ${valueText(restitution)}, A leaves at ${valueText(finalA)} m/s and B at ${valueText(finalB)} m/s.`}`}
      world={{ x: -5.25, y: -2.6, width: 10.5, height: 5.5 }}
      height={390}
      padding={22}
      mode={mode}
    >
      {[
        { heading: 'Before impact', y: 2.7 },
        { heading: 'After impact', y: 0.08 },
      ].map(({ heading, y }) => (
        <WorldLabel key={heading} at={{ x: 0, y }} dy={-4} text={heading} />
      ))}
      {[1, -1.6].map((y) => (
        <Line
          key={y}
          from={{ x: -5.1, y: y - 0.43 }}
          to={{ x: 5.1, y: y - 0.43 }}
        />
      ))}
      {blocks.map(({ x, y, label, velocity }) => (
        <g key={`${label}-${String(y)}`}>
          <Body
            bounds={{
              x: x - (label === 'A + B' ? 1.34 : 0.67),
              y: y - 0.43,
              width: label === 'A + B' ? 2.68 : 1.34,
              height: 0.85,
            }}
          />
          <WorldLabel at={{ x, y }} text={label} italic={false} />
          {velocity === 0 && (
            <WorldLabel at={{ x, y: y + 0.78 }} text="0 m/s" />
          )}
        </g>
      ))}
      <ForceSet
        arrows={blocks.map(({ x, y, velocity }) => ({
          from: { x, y: y + 0.76 },
          to: { x: x + velocity * scale, y: y + 0.76 },
          text: `${valueText(velocity)} m/s`,
        }))}
      />
    </Diagram>
  );
}
