import { Diagram } from '../diagram';
import { Line, WorldLabel, valueText } from '../drawing';
import { tankPressure } from './hydrostatics';
import { Hatch } from '../primitives/hatch';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';
import type { FluidLayer } from './hydrostatics';

/** Draw stable immiscible layers with their interfaces and cumulative gauge pressure. */
export function TankLayers({
  layers,
  showResults = true,
  mode,
}: {
  showResults?: boolean;
  layers: readonly (FluidLayer & { name: string })[];
  mode: DiagramMode;
}) {
  if (!layers.length)
    throw new RangeError('A tank diagram needs a liquid layer.');
  const pressure = tankPressure(layers);
  const depth = layers.reduce((sum, layer) => sum + layer.depth, 0);
  const interfaces = [depth];
  for (const layer of layers) {
    interfaces.push((interfaces.at(-1) ?? depth) - layer.depth);
  }
  const bands = layers.map((layer, index) => ({
    ...layer,
    top: interfaces[index] ?? depth,
    bottom: interfaces[index + 1] ?? 0,
    pressure: pressure[index + 1] ?? 0,
  }));
  const width = depth * 0.7;
  const maxPressure = pressure.at(-1) ?? 1;
  const pressureX = (value: number) =>
    width * (1.35 + (value / maxPressure) * 0.78);
  return (
    <Diagram
      title="Layered liquids in an open tank"
      mode={mode}
      width={500}
      height={325}
      world={{ x: 0, y: 0, width: pressureX(maxPressure), height: depth }}
      padding={36}
      description={`Gauge pressure is zero at the free surface. Downwards from the surface: ${bands.map((band) => `${band.name}, ${valueText(band.depth)} m thick at ${valueText(band.density)} kg/m³${showResults ? `, brings gauge pressure to ${valueText(band.pressure / 1000)} kPa` : ''}`).join('; ')}. The pressure increases linearly within each liquid.`}
    >
      <WorldPath
        points={[
          { x: 0, y: depth * 1.05 },
          { x: 0, y: 0 },
          { x: width, y: 0 },
          { x: width, y: depth * 1.05 },
        ]}
      />
      {bands.map(({ top, bottom, name, pressure, depth: thickness }, index) => (
        <g key={index}>
          <Hatch
            bounds={{ x: 0, y: bottom, width: width * 0.21, height: thickness }}
            spacing={index % 2 ? 4 : 8}
          />
          <Line from={{ x: 0, y: top }} to={{ x: width, y: top }} />
          <WorldLabel
            at={{ x: width * 0.61, y: (top + bottom) / 2 }}
            text={name}
          />
          <Line
            from={{ x: pressureX(0), y: bottom }}
            to={{ x: pressureX(pressure), y: bottom }}
            dashed
          />
        </g>
      ))}
      <Line
        from={{ x: pressureX(0), y: 0 }}
        to={{ x: pressureX(0), y: depth }}
      />
      <WorldPath
        points={[
          { x: pressureX(0), y: depth },
          ...bands.map(({ pressure, bottom }) => ({
            x: pressureX(pressure),
            y: bottom,
          })),
        ]}
      />
      <WorldLabel
        at={{ x: pressureX(maxPressure / 2), y: depth }}
        dy={-13}
        text="Gauge pressure"
      />
      <WorldLabel
        at={{ x: pressureX(maxPressure / 2), y: 0 }}
        dy={16}
        text={
          showResults ? `${valueText(maxPressure / 1000)} kPa` : 'p at base'
        }
      />
    </Diagram>
  );
}
