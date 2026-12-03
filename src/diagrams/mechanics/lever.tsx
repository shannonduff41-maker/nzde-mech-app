import { Diagram } from '../diagram';
import { valueText } from '../drawing';
import { ForceSet } from '../force-set';
import { Beam } from '../primitives/beam';
import { DimensionLine } from '../primitives/dimension-line';
import { Support } from '../primitives/support';

import type { DiagramMode } from '../theme';

interface LeverLoad {
  at: number;
  direction: 'up' | 'down';
  label: string;
  magnitude?: number;
}

/** Draw the lines of action of transverse forces on a lever, with distances in metres. */
export function Lever({
  loads,
  pivot = true,
  mode = 'light',
}: {
  loads: readonly LeverLoad[];
  pivot?: boolean;
  mode?: DiagramMode;
}) {
  const span = Math.max(0.1, ...loads.map(({ at }) => at));
  const depth = span / 14;
  const origin = { x: 0, y: -depth / 2 };
  const arm = (distance: number) => `${valueText(distance)} m`;
  const name = ({ label, magnitude }: LeverLoad) =>
    magnitude === undefined ? label : `${label} ${valueText(magnitude)} N`;
  const details = loads
    .map(
      (load) =>
        `${name(load)} acts ${load.direction}wards at ${arm(load.at)} from the left end.`,
    )
    .join(' ');
  return (
    <Diagram
      title={pivot ? 'Lever with a pivot' : 'Lever with a force couple'}
      description={pivot ? `The pin is at the left end. ${details}` : details}
      world={{
        x: -0.2 * span,
        y: -0.47 * span,
        width: 1.4 * span,
        height: 1.02 * span,
      }}
      height={355}
      padding={15}
      mode={mode}
    >
      <Beam from={{ x: 0, y: 0 }} to={{ x: span, y: 0 }} depth={depth} />
      {pivot && <Support at={origin} kind="pin" />}
      <ForceSet
        arrows={loads.map((load) => {
          const at = { x: load.at, y: depth / 2 };
          const top = { x: load.at, y: span * 0.33 };
          return {
            from: load.direction === 'up' ? at : top,
            to: load.direction === 'up' ? top : at,
            text: name(load),
          };
        })}
      />
      {pivot ? (
        loads.map(({ at }, index) => (
          <DimensionLine
            key={index}
            from={origin}
            to={{ x: at, y: origin.y }}
            offset={-(0.18 + 0.14 * index) * span}
            label={{ text: arm(at) }}
          />
        ))
      ) : (
        <DimensionLine
          from={origin}
          to={{ x: span, y: origin.y }}
          offset={-0.22 * span}
          label={{ text: arm(span) }}
        />
      )}
    </Diagram>
  );
}
