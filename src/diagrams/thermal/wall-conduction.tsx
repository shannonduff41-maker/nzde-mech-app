import { Diagram } from '../diagram';
import { Dot, Line, WorldLabel, valueText } from '../drawing';
import { wallProfile } from './thermal-model';
import { Hatch } from '../primitives/hatch';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type { WallLayer } from './thermal-model';

/** Draw the steady temperature profile through a planar wall on an equal distance scale. */
export function WallConduction({
  layers,
  left,
  right,
  mode,
}: {
  layers: readonly WallLayer[];
  /** Surface temperature in °C. */
  left: number;
  /** Surface temperature in °C. */
  right: number;
  mode: DiagramMode;
}) {
  const { points, heatFlux } = wallProfile(layers, left, right);
  const length = points.at(-1)?.x ?? 1;
  const difference = Math.abs(left - right);
  const x = (distance: number) => (distance * 7) / length;
  const y = (temperature: number) =>
    difference
      ? 0.65 + ((temperature - Math.min(left, right)) * 2.7) / difference
      : 2;
  const profile = points.map((point) => ({ x: x(point.x), y: y(point.y) }));
  return (
    <Diagram
      title="Steady conduction through a layered wall"
      mode={mode}
      width={500}
      height={300}
      padding={39}
      world={{ x: 0, y: -0.5, width: 7, height: 5 }}
      description={`One-dimensional steady conduction with constant conductivity in each layer, perfect thermal contact and no surface films. Surface temperatures are ${valueText(left)} °C on the left and ${valueText(right)} °C on the right. ${layers.map((layer, index) => `${layer.name} is ${valueText(layer.thickness)} m thick with conductivity ${valueText(layer.conductivity)} W/(m·K) and ends at ${valueText(points[index + 1]?.y ?? right)} °C`).join('; ')}. ${heatFlux === 0 ? 'There is no heat flow.' : `Heat flux is ${valueText(Math.abs(heatFlux))} W/m² towards the ${heatFlux > 0 ? 'right' : 'left'}.`}`}
    >
      {profile.map(({ x: boundary }, index) => (
        <Line
          key={index}
          from={{ x: boundary, y: -0.12 }}
          to={{ x: boundary, y: 4 }}
          dashed={index !== 0 && index !== profile.length - 1}
        />
      ))}
      <Line from={{ x: 0, y: 0 }} to={{ x: 7, y: 0 }} />
      <Line from={{ x: 0, y: 4 }} to={{ x: 7, y: 4 }} />
      {profile.slice(1).map((point, index) => {
        const start = profile[index]?.x ?? 0;
        return (
          <Hatch
            key={index}
            bounds={{ x: start, y: 3.68, width: point.x - start, height: 0.32 }}
            spacing={index % 2 ? 4 : 7}
          />
        );
      })}
      <WorldPath points={profile} />
      {profile.map((point, index) => (
        <Dot key={index} at={point} />
      ))}
      <WorldLabel at={{ x: 3.5, y: 4 }} dy={-14} text="Temperature (°C)" />
      <WorldLabel at={{ x: 0, y: y(left) }} dx={-20} text={valueText(left)} />
      <WorldLabel at={{ x: 7, y: y(right) }} dx={20} text={valueText(right)} />
      <WorldLabel at={{ x: 0, y: 0 }} dy={13} text="0" />
      <WorldLabel at={{ x: 7, y: 0 }} dy={13} text={valueText(length)} />
      <WorldLabel at={{ x: 3.5, y: 0 }} dy={26} text="Distance (m)" />
    </Diagram>
  );
}
