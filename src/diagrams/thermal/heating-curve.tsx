import { Diagram } from '../diagram';
import { Line, WorldLabel, valueText } from '../drawing';
import { heatingStages } from './thermal-model';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type { WaterProperties } from './thermal-model';

const stages = ['Ice', 'Melting', 'Liquid water', 'Boiling', 'Steam'];

/** Draw the energy–temperature path from ice to steam with numeric plateau widths. */
export function HeatingCurve({
  mass,
  start,
  end,
  properties,
  mode,
}: {
  mass: number;
  start: number;
  end: number;
  properties: WaterProperties;
  mode: DiagramMode;
}) {
  const points = heatingStages(mass, start, end, properties);
  const total = points.at(-1)?.x ?? 1;
  const spread = end - start;
  const x = (energy: number) => (7 * energy) / total;
  const y = (temperature: number) => (4 * (temperature - start)) / spread;
  const path = points.map((point) => ({ x: x(point.x), y: y(point.y) }));
  const temperatures = [...new Set([start, 0, 100, end])];
  return (
    <Diagram
      title="Heating curve of water"
      mode={mode}
      width={500}
      height={300}
      world={{ x: -0.6, y: -0.5, width: 7.6, height: 4.5 }}
      padding={38}
      description={`${valueText(mass)} kg of water near standard atmospheric pressure, with constant heat capacities and no heat loss. Begins at ${valueText(start)} °C. ${points
        .slice(1)
        .map(
          (point, index) =>
            `${stages[index] ?? 'Stage'} ends at ${valueText(point.y)} °C after ${valueText(point.x)} kJ of cumulative heat input.`,
        )
        .join(
          ' ',
        )} Temperature stays constant while ice melts and while liquid water boils.`}
    >
      <WorldPath
        points={[
          { x: 0, y: 4 },
          { x: 0, y: 0 },
          { x: 7, y: 0 },
        ]}
      />
      {temperatures.map((temperature) => (
        <Line
          key={temperature}
          from={{ x: -0.12, y: y(temperature) }}
          to={{ x: 0, y: y(temperature) }}
        />
      ))}
      {[0, 100].map((temperature) => (
        <WorldLabel
          key={temperature}
          at={{ x: 0, y: y(temperature) }}
          dx={-23}
          text={valueText(temperature)}
        />
      ))}
      <WorldLabel
        at={{ x: 0, y: 4 }}
        dx={13}
        dy={-15}
        text="Temperature (°C)"
      />
      <WorldLabel at={{ x: 3.5, y: 0 }} dy={29} text="Heat added (kJ)" />
      {[0, 0.5, 1].map((fraction) => (
        <WorldLabel
          key={fraction}
          at={{ x: 7 * fraction, y: 0 }}
          dy={12}
          text={valueText(total * fraction)}
        />
      ))}
      <WorldPath points={path} />
      <WorldLabel
        at={{ x: (x(points[1]?.x ?? 0) + x(points[2]?.x ?? 0)) / 2, y: y(0) }}
        dx={12}
        dy={-14}
        text="Melting"
      />
      <WorldLabel
        at={{ x: (x(points[3]?.x ?? 0) + x(points[4]?.x ?? 0)) / 2, y: y(100) }}
        dy={14}
        text="Boiling"
      />
    </Diagram>
  );
}
