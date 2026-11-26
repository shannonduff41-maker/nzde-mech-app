import { Diagram } from '../diagram';
import { useDiagram } from '../diagram-context';
import { Line, valueText, WorldLabel } from '../drawing';
import { ForceSet } from '../force-set';
import { coordinates } from '../geometry';
import { Dimension } from '../primitives/dimension';

import type { DiagramMode } from '../theme';

function SpecimenOutline() {
  const { map, theme } = useDiagram();
  const p = (x: number, y: number) => coordinates(map({ x, y }));
  return (
    <path
      d={`M ${p(-4, 0.83)} L ${p(-3, 0.83)} Q ${p(-2.65, 0.83)} ${p(-2.48, 0.57)} Q ${p(-2.3, 0.31)} ${p(-2, 0.31)} L ${p(2, 0.31)} Q ${p(2.3, 0.31)} ${p(2.48, 0.57)} Q ${p(2.65, 0.83)} ${p(3, 0.83)} L ${p(4, 0.83)} L ${p(4, -0.83)} L ${p(3, -0.83)} Q ${p(2.65, -0.83)} ${p(2.48, -0.57)} Q ${p(2.3, -0.31)} ${p(2, -0.31)} L ${p(-2, -0.31)} Q ${p(-2.3, -0.31)} ${p(-2.48, -0.57)} Q ${p(-2.65, -0.83)} ${p(-3, -0.83)} L ${p(-4, -0.83)} Z`}
      fill={theme.bodyFill}
      stroke={theme.ink}
      strokeWidth={theme.stroke.medium}
    />
  );
}

/** Show the undeformed round specimen, with original gauge length and diameter in millimetres. */
export function TensileSpecimen({
  gaugeLength,
  diameter,
  mode = 'light',
}: {
  gaugeLength: number;
  diameter: number;
  mode?: DiagramMode;
}) {
  return (
    <Diagram
      title="Round tensile-test specimen"
      description={`Schematic side view of a round tensile specimen. Wide grip ends taper to a parallel gauge section. Gauge marks enclose the original ${valueText(gaugeLength)} mm gauge length and the original diameter is ${valueText(diameter)} mm. Axial tensile forces pull outwards at the grips.`}
      world={{ x: -5.8, y: -2.3, width: 11.6, height: 4.6 }}
      height={278}
      padding={12}
      mode={mode}
    >
      <SpecimenOutline />
      {[-1.55, 1.55].map((x) => (
        <Line key={x} from={{ x, y: -0.31 }} to={{ x, y: 0.31 }} />
      ))}
      <Dimension
        from={{ x: -1.55, y: 0.31 }}
        to={{ x: 1.55, y: 0.31 }}
        offset={1.1}
        label={{ text: `${valueText(gaugeLength)} mm` }}
      />
      <Dimension
        from={{ x: 0.55, y: 0.31 }}
        to={{ x: 0.55, y: -0.31 }}
        offset={0.55}
        label={{ text: '' }}
      />
      <WorldLabel
        at={{ x: 1.1, y: 0 }}
        text={`Diameter ${valueText(diameter)} mm`}
        dx={31}
        dy={39}
      />
      <ForceSet
        arrows={[
          { from: { x: -4, y: 0 }, to: { x: -5.7, y: 0 }, text: 'F' },
          { from: { x: 4, y: 0 }, to: { x: 5.7, y: 0 }, text: 'F', side: -1 },
        ]}
      />
    </Diagram>
  );
}
