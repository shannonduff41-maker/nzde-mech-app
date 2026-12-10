import { useState } from 'react';

import { Diagram } from '../diagram';
import { Dot, Line, WorldLabel, valueText } from '../drawing';
import { wallProfile } from './thermal-model';
import { ThermalSlider } from './thermal-slider';
import { DiagramData } from '../mechanics/diagram-data';
import { Hatch } from '../primitives/hatch';
import { WorldPath } from '../primitives/world-path';

import type { ThermalRange } from './thermal-slider';
import type { DiagramMode } from '../theme';
import type { WallLayer } from './thermal-model';

/** Draw the steady temperature profile through a planar wall on an equal distance scale. */
export function WallConduction({
  layers: initialLayers,
  left,
  right,
  mode,
  interactive,
}: {
  layers: readonly WallLayer[];
  /** Surface temperature in °C. */
  left: number;
  /** Surface temperature in °C. */
  right: number;
  mode: DiagramMode;
  interactive?: {
    layer: number;
    /** Slider range in mm. */
    thickness: ThermalRange;
    conductivity: ThermalRange;
    /** Common area in m². */
    area: number;
  };
}) {
  const [thickness, setThickness] = useState<number>();
  const [conductivity, setConductivity] = useState<number>();
  const layers = initialLayers.map((layer, index) =>
    index === interactive?.layer
      ? {
          ...layer,
          thickness:
            thickness === undefined ? layer.thickness : thickness / 1000,
          conductivity: conductivity ?? layer.conductivity,
        }
      : layer,
  );
  const selected = interactive && layers[interactive.layer];
  const { points, heatFlux } = wallProfile(layers, left, right);
  const length = points.at(-1)?.x ?? 1;
  const difference = Math.abs(left - right);
  const x = (distance: number) => (distance * 7) / length;
  const y = (temperature: number) =>
    difference
      ? 0.65 + ((temperature - Math.min(left, right)) * 2.7) / difference
      : 2;
  const profile = points.map((point) => ({ x: x(point.x), y: y(point.y) }));
  const drawing = (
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
  if (!interactive || !selected) return drawing;
  return (
    <>
      {drawing}
      <ThermalSlider
        label={`${selected.name} thickness`}
        unit="mm"
        spokenUnit="millimetres"
        range={interactive.thickness}
        value={thickness ?? selected.thickness * 1000}
        onChange={setThickness}
      />
      <ThermalSlider
        label={`${selected.name} conductivity`}
        unit="W/(m·K)"
        spokenUnit="watts per metre kelvin"
        range={interactive.conductivity}
        value={selected.conductivity}
        onChange={setConductivity}
      />
      <p>
        Heat flow through {valueText(interactive.area)} m² is{' '}
        <strong>{valueText(Math.abs(heatFlux * interactive.area))} W</strong>
        {heatFlux === 0
          ? '.'
          : ` towards the ${heatFlux > 0 ? 'right' : 'left'}.`}
      </p>
      <DiagramData
        title="Wall layers"
        columns={['Layer', 'd (mm)', 'k (W/(m·K))', 'Right face (°C)']}
        rows={layers.map((layer, index) => [
          layer.name,
          valueText(layer.thickness * 1000),
          valueText(layer.conductivity),
          valueText(points[index + 1]?.y ?? right),
        ])}
      />
    </>
  );
}
