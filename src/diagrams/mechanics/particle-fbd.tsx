import { Diagram } from '../diagram';
import { Dot, valueText } from '../drawing';
import { ForceSet } from '../force-set';
import { Axes } from '../primitives/axes';

import type { DiagramMode } from '../theme';

export interface ParticleForce {
  label: string;
  /** Direction in degrees anticlockwise from positive x. */
  angle: number;
  /** Non-negative force magnitude in newtons. Omit for an unknown. */
  magnitude?: number;
  /** Draw this direction schematically without stating the angle as a given. */
  schematic?: boolean;
}

/** Draw an isolated particle and its applied forces. Supply weight explicitly when relevant. */
export function ParticleFBD({
  forces,
  mode = 'light',
}: {
  forces: readonly ParticleForce[];
  mode?: DiagramMode;
}) {
  const origin = { x: 0, y: 0 };
  const max = Math.max(1, ...forces.map(({ magnitude }) => magnitude ?? 0));
  const arrowText = ({ label, magnitude }: ParticleForce) =>
    magnitude === undefined ? label : `${label}  ${valueText(magnitude)} N`;
  const arrows = forces.map((force) => {
    const radians = (force.angle * Math.PI) / 180;
    const length =
      force.magnitude === undefined
        ? 2.3
        : force.magnitude === 0
          ? 0
          : 3 * Math.max(0.14, force.magnitude / max);
    return {
      from: origin,
      to: { x: length * Math.cos(radians), y: length * Math.sin(radians) },
      text: arrowText(force),
    };
  });
  return (
    <Diagram
      title="Particle free-body diagram"
      description={`Isolated particle. Positive x points right, positive y points up. Directions are measured anticlockwise from positive x. ${forces.map((force) => (force.schematic ? `${arrowText(force)} is shown schematically.` : `${arrowText(force)} acts at ${valueText(((force.angle % 360) + 360) % 360)}°.`)).join(' ')}`}
      world={{ x: -4.1, y: -3.5, width: 8.2, height: 7 }}
      padding={14}
      height={425}
      mode={mode}
    >
      <Axes origin={{ x: -3.7, y: -3 }} xLength={1.05} yLength={1.05} />
      <ForceSet arrows={arrows} />
      <Dot at={origin} />
    </Diagram>
  );
}
