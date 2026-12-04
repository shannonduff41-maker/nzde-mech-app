import { Diagram } from '../diagram';
import { Line, WorldLabel, valueText } from '../drawing';
import { barometerHead, lessonAtmosphere } from './hydrostatics';
import { Dimension } from '../primitives/dimension';
import { Hatch } from '../primitives/hatch';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

/** Show a sealed liquid-column barometer with its head measured from the cistern surface. */
export function Barometer({
  density,
  atmosphere = lessonAtmosphere,
  vapourPressure = 0,
  liquid,
  showHeight = true,
  showPressure = true,
  mode,
}: {
  density: number;
  atmosphere?: number;
  vapourPressure?: number;
  liquid: string;
  showHeight?: boolean;
  showPressure?: boolean;
  mode: DiagramMode;
}) {
  const head = barometerHead(atmosphere, density, vapourPressure);
  const top = head * 1.26;
  const halfWidth = head * 0.078;
  return (
    <Diagram
      title={`${liquid} barometer`}
      description={`${showPressure ? `Atmospheric pressure ${valueText(atmosphere / 1000)} kPa` : 'The atmosphere'} supports ${showHeight ? `${valueText(head)} m` : 'a column'} of ${liquid.toLowerCase()} at ${valueText(density)} kg/m³ above the cistern surface. The sealed space contains ${vapourPressure === 0 ? 'an ideal vacuum' : `vapour at ${valueText(vapourPressure / 1000)} kPa`}.`}
      mode={mode}
      height={350}
      width={500}
      padding={41}
      world={{
        x: -head * 0.4,
        y: -head * 0.2,
        width: head * 0.8,
        height: top + head * 0.2,
      }}
    >
      <Hatch
        bounds={{ x: -halfWidth, y: 0, width: 2 * halfWidth, height: head }}
      />
      <Hatch
        bounds={{
          x: -head * 0.4,
          y: -head * 0.2,
          width: head * 0.69,
          height: head * 0.2,
        }}
      />
      <WorldPath
        points={[
          { x: -head * 0.4, y: head * 0.05 },
          { x: -head * 0.4, y: -head * 0.2 },
          { x: head * 0.29, y: -head * 0.2 },
          { x: head * 0.29, y: head * 0.05 },
        ]}
      />
      <WorldPath
        points={[
          { x: -halfWidth, y: -head * 0.12 },
          { x: -halfWidth, y: top },
          { x: halfWidth, y: top },
          { x: halfWidth, y: -head * 0.12 },
        ]}
      />
      <Line from={{ x: -halfWidth, y: head }} to={{ x: halfWidth, y: head }} />
      <Line from={{ x: -head * 0.4, y: 0 }} to={{ x: -halfWidth, y: 0 }} />
      <Line from={{ x: halfWidth, y: 0 }} to={{ x: head * 0.29, y: 0 }} />
      <WorldLabel
        at={{ x: 0, y: top }}
        dy={-14}
        text={vapourPressure === 0 ? 'Vacuum' : 'Vapour'}
      />
      <WorldLabel
        at={{ x: -head * 0.33, y: 0 }}
        dx={-9}
        dy={-16}
        text="pₐₜₘ"
        italic
      />
      <WorldLabel at={{ x: 0, y: -head * 0.2 }} dy={16} text={liquid} />
      <Dimension
        from={{ x: head * 0.29, y: 0 }}
        to={{ x: head * 0.29, y: head }}
        offset={-head * 0.08}
        label={{ text: showHeight ? `${valueText(head)} m` : 'h' }}
      />
      <Line
        from={{ x: halfWidth, y: head }}
        to={{ x: head * 0.29, y: head }}
        dashed
      />
    </Diagram>
  );
}
