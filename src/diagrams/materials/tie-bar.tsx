import { Diagram } from '../diagram';
import { WorldLabel, valueText } from '../drawing';
import { ForceSet } from '../force-set';
import { Beam } from '../primitives/beam';
import { Dimension } from '../primitives/dimension';

import type { DiagramMode } from '../theme';

/** Show a prismatic tie in uniaxial tension, with length and diameter supplied in millimetres. */
export function TieBar({
  length,
  diameter,
  force,
  mode = 'light',
}: {
  length: number;
  diameter: number;
  force: number;
  mode?: DiagramMode;
}) {
  const depth = Math.max(length * 0.04, Math.min(diameter, length * 0.18));
  const exaggerated = depth !== diameter;
  const f = `${valueText(force)} kN`;
  const left = { x: 0, y: 0 };
  const right = { x: length, y: 0 };
  return (
    <Diagram
      title="Tie bar in tension"
      description={`Round tie bar, ${valueText(length)} mm long and ${valueText(diameter)} mm in diameter. Equal ${f} axial forces pull outwards at both ends.${exaggerated ? ' The diameter is drawn schematically.' : ''}`}
      world={{
        x: -length * 0.26,
        y: -length * 0.36,
        width: length * 1.52,
        height: length * 0.75,
      }}
      height={278}
      padding={13}
      mode={mode}
    >
      <Beam from={left} to={right} depth={depth} />
      <Dimension
        from={{ x: 0, y: depth / 2 }}
        to={{ x: length, y: depth / 2 }}
        offset={length * 0.17}
        label={{ text: `${valueText(length)} mm` }}
      />
      <Dimension
        from={{ x: length * 0.45, y: depth / 2 }}
        to={{ x: length * 0.45, y: -depth / 2 }}
        offset={length * 0.13}
        label={{ text: '' }}
      />
      <WorldLabel
        at={{ x: length * 0.58, y: -depth / 2 }}
        dx={25}
        dy={22}
        text={`Diameter ${valueText(diameter)} mm`}
      />
      <ForceSet
        arrows={[
          { from: left, to: { x: -length * 0.32, y: 0 }, text: f, side: -1 },
          { from: right, to: { x: length * 1.32, y: 0 }, text: f },
        ]}
      />
    </Diagram>
  );
}
