import { BeamLoads } from './beam-loads';
import { ParticleFBD } from './particle-fbd';

import type { ParticleForce } from './particle-fbd';
import type { BeamModel } from '../../engine/beam';
import type { DiagramMode } from '../theme';

/** Display the given forces and a separate beam setup without revealing reactions. */
export function StaticsPair({
  forces,
  model,
  mode,
}: {
  forces: readonly ParticleForce[];
  model: BeamModel;
  mode?: DiagramMode;
}) {
  return (
    <>
      <ParticleFBD forces={forces} {...(mode && { mode })} />
      <BeamLoads
        model={model}
        showReactions={false}
        showLoadStations
        pointLabelsAbove
        {...(mode && { mode })}
      />
    </>
  );
}
