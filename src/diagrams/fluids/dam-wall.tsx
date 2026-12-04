import { Diagram } from '../diagram';
import { Line, WorldLabel, valueText } from '../drawing';
import { damPressure } from './hydrostatics';
import { Dimension } from '../primitives/dimension';
import { ForceArrow } from '../primitives/force-arrow';
import { Hatch } from '../primitives/hatch';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

/** Show vertical dam loading as a pressure triangle and the resultant at its centre of pressure. */
export function DamWall({
  depth,
  density,
  showResults = true,
  mode,
}: {
  depth: number;
  density: number;
  showResults?: boolean;
  mode: DiagramMode;
}) {
  const { base, resultant, height } = damPressure(depth, density);
  const width = depth * 0.72;
  return (
    <Diagram
      title="Hydrostatic pressure on a vertical dam"
      mode={mode}
      width={500}
      height={310}
      padding={40}
      world={{ x: -width * 1.18, y: 0, width: width * 2.28, height: depth }}
      description={`A vertical wall holds ${valueText(depth)} m of liquid at ${valueText(density)} kg/m³. Gauge pressure rises linearly from zero at the surface to ${showResults ? `${valueText(base / 1000)} kPa` : 'its maximum'} at the base.${showResults ? ` The horizontal resultant toward the wall is ${valueText(resultant / 1000)} kN per metre of wall width and acts ${valueText(height)} m above the base.` : ''} The reverse side is exposed to atmosphere.`}
    >
      <Hatch
        bounds={{ x: 0, y: 0, width: depth * 0.13, height: depth * 1.07 }}
      />
      <WorldPath
        points={[
          { x: 0, y: 0 },
          { x: 0, y: depth * 1.07 },
          { x: depth * 0.13, y: depth * 1.07 },
          { x: depth * 0.13, y: 0 },
        ]}
      />
      <Line from={{ x: -width, y: depth }} to={{ x: 0, y: depth }} />
      <WorldPath
        points={[
          { x: 0, y: depth },
          { x: -width, y: 0 },
          { x: 0, y: 0 },
        ]}
        closed
        weight="thin"
      />
      {[0.2, 0.55, 0.8].map((fraction) => (
        <ForceArrow
          key={fraction}
          monochrome
          from={{ x: -width * (1 - fraction), y: depth * fraction }}
          to={{ x: 0, y: depth * fraction }}
        />
      ))}
      {showResults && (
        <ForceArrow
          monochrome
          from={{ x: (-width * 2) / 3, y: height }}
          to={{ x: 0, y: height }}
          label={{ text: 'R', italic: true }}
          dashed
        />
      )}
      <WorldLabel
        at={{ x: -width / 2, y: 0 }}
        text={showResults ? `${valueText(base / 1000)} kPa` : 'p at base'}
        dy={16}
      />
      <Dimension
        from={{ x: depth * 0.13, y: 0 }}
        to={{ x: depth * 0.13, y: depth }}
        offset={-depth * 0.28}
        label={{ text: `${valueText(depth)} m` }}
      />
    </Diagram>
  );
}
