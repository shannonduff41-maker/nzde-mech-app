import { Diagram } from '../diagram';
import { useDiagram } from '../diagram-context';
import { Dot, Line, WorldLabel, valueText } from '../drawing';
import { ForceSet } from '../force-set';
import { coordinates } from '../geometry';
import { Body } from '../primitives/body';
import { Hatch } from '../primitives/hatch';

import type { DiagramMode } from '../theme';

function Rope({ moving }: { moving: boolean }) {
  const { map, scale, theme } = useDiagram();
  const p = (x: number, y: number) => coordinates(map({ x, y }));
  const radius = String(scale);
  return (
    <path
      d={
        moving
          ? `M ${p(-1, 3.52)} L ${p(-1, 0)} A ${radius} ${radius} 0 0 0 ${p(1, 0)} L ${p(1, 2.1)} A ${radius} ${radius} 0 0 1 ${p(3, 2.1)} L ${p(3, 0.4)}`
          : `M ${p(-1, 0.4)} L ${p(-1, 2.1)} A ${radius} ${radius} 0 0 1 ${p(1, 2.1)} L ${p(1, -0.35)}`
      }
      fill={theme.noPaint}
      stroke={theme.ink}
      strokeWidth={theme.stroke.medium}
    />
  );
}

function Wheel({ x, y }: { x: number; y: number }) {
  const { map, scale, theme } = useDiagram();
  const centre = map({ x, y });
  return (
    <>
      <circle
        cx={centre.x}
        cy={centre.y}
        r={scale}
        fill={theme.bodyFill}
        stroke={theme.ink}
        strokeWidth={theme.stroke.medium}
      />
      <Dot at={{ x, y }} />
    </>
  );
}

/** Show a static, massless rope on frictionless, massless pulleys. The suspended load is in newtons. */
export function PulleySystem({
  kind,
  load,
  showTension = true,
  mode = 'light',
}: {
  kind: 'fixed' | 'moving';
  load: number;
  showTension?: boolean;
  mode?: DiagramMode;
}) {
  const moving = kind === 'moving';
  const tension = load / (moving ? 2 : 1);
  const x = moving ? 0 : 1;
  const top = moving ? -1.3 : -0.35;
  return (
    <Diagram
      title={moving ? 'Movable pulley with a fixed redirect' : 'Fixed pulley'}
      description={`Static equilibrium with a light rope and ideal frictionless, massless pulleys. ${moving ? 'Two vertical rope legs support the movable pulley' : 'One vertical rope leg supports the suspended load'}. The load is ${valueText(load)} N. ${showTension ? `Every leg of the same rope has tension ${valueText(tension)} N. The free end is pulled vertically downwards with that force.` : 'The free end is pulled vertically downwards.'}`}
      world={{
        x: moving ? -2.4 : -2.6,
        y: -3.2,
        width: moving ? 6.8 : 5.2,
        height: 7.1,
      }}
      height={495}
      padding={16}
      mode={mode}
    >
      <Hatch
        bounds={{
          x: moving ? -1.6 : -0.7,
          y: 3.52,
          width: moving ? 4.3 : 1.4,
          height: 0.22,
        }}
      />
      <Line
        from={{ x: moving ? 2 : 0, y: 3.52 }}
        to={{ x: moving ? 2 : 0, y: 2.1 }}
      />
      <Wheel x={moving ? 2 : 0} y={2.1} />
      {moving && (
        <>
          <Wheel x={0} y={0} />
          <Line from={{ x: 0, y: 0 }} to={{ x: 0, y: top }} />
        </>
      )}
      <Rope moving={moving} />
      <Body
        bounds={{ x: x - 0.68, y: top - 0.72, width: 1.36, height: 0.72 }}
      />
      <WorldLabel at={{ x, y: top - 0.36 }} text="Load" />
      <ForceSet
        arrows={[
          {
            from: { x, y: top - 0.72 },
            to: { x, y: top - 1.52 },
            text: `${valueText(load)} N`,
            side: 1,
          },
          {
            from: { x: moving ? 3 : -1, y: 0.4 },
            to: { x: moving ? 3 : -1, y: -0.63 },
            text: 'Effort',
            side: moving ? 1 : -1,
          },
          ...[-1, 1].map(
            (leg) =>
              ({
                from: { x: leg, y: 0.5 },
                to: { x: leg, y: 1.55 },
                text: 'T',
                side: leg < 0 ? 1 : -1,
              }) satisfies {
                from: { x: number; y: number };
                to: { x: number; y: number };
                text: string;
                side: 1 | -1;
              },
          ),
        ]}
      />
    </Diagram>
  );
}
