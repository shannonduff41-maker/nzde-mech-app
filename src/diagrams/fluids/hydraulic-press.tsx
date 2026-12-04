import { Diagram } from '../diagram';
import { WorldLabel, valueText } from '../drawing';
import { ForceArrow } from '../primitives/force-arrow';
import { Hatch } from '../primitives/hatch';
import { WorldPath } from '../primitives/world-path';

import type { DiagramMode } from '../theme';

/** Show the small and large pistons of a level press with one connected fluid. */
export function HydraulicPress({
  small,
  large,
  mode,
}: {
  small: number;
  large: number;
  mode: DiagramMode;
}) {
  return (
    <Diagram
      title="Level hydraulic press"
      description={`Schematic section of two level pistons connected by a liquid-filled passage. The input force points downwards on the ${valueText(small)} mm diameter piston on the left. The fluid pushes upwards on the ${valueText(large)} mm diameter piston on the right.`}
      world={{ x: 0, y: 0, width: 10, height: 4 }}
      width={500}
      height={285}
      padding={32}
      mode={mode}
    >
      <Hatch bounds={{ x: 1, y: 0.5, width: 8, height: 0.5 }} />
      <Hatch bounds={{ x: 1, y: 1, width: 2, height: 1.5 }} />
      <Hatch bounds={{ x: 6, y: 1, width: 3, height: 1.5 }} />
      <WorldPath
        points={[
          { x: 1, y: 3 },
          { x: 1, y: 0.5 },
          { x: 9, y: 0.5 },
          { x: 9, y: 3 },
        ]}
      />
      <WorldPath
        points={[
          { x: 3, y: 3 },
          { x: 3, y: 1 },
          { x: 6, y: 1 },
          { x: 6, y: 3 },
        ]}
      />
      <WorldPath
        points={[
          { x: 1, y: 2.5 },
          { x: 3, y: 2.5 },
        ]}
        weight="heavy"
      />
      <WorldPath
        points={[
          { x: 6, y: 2.5 },
          { x: 9, y: 2.5 },
        ]}
        weight="heavy"
      />
      <ForceArrow monochrome from={{ x: 2, y: 4.15 }} to={{ x: 2, y: 2.6 }} />
      <ForceArrow
        monochrome
        from={{ x: 7.5, y: 2.6 }}
        to={{ x: 7.5, y: 4.15 }}
      />
      <WorldLabel
        at={{ x: 2, y: 0.5 }}
        dy={19}
        text={`⌀ ${valueText(small)} mm`}
      />
      <WorldLabel
        at={{ x: 7.5, y: 0.5 }}
        dy={19}
        text={`⌀ ${valueText(large)} mm`}
      />
    </Diagram>
  );
}
