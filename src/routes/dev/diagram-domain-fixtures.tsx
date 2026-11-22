import { StressStrainCurve } from '../../diagrams/materials/stress-strain-curve';
import { TensileSpecimen } from '../../diagrams/materials/tensile-specimen';
import { TieBar } from '../../diagrams/materials/tie-bar';
import { BeamLoads } from '../../diagrams/mechanics/beam-loads';
import { Collision } from '../../diagrams/mechanics/collision';
import { CompositeArea } from '../../diagrams/mechanics/composite-area';
import { ForcePolygon } from '../../diagrams/mechanics/force-polygon';
import { ParticleFBD } from '../../diagrams/mechanics/particle-fbd';
import { Projectile } from '../../diagrams/mechanics/projectile';
import { PulleySystem } from '../../diagrams/mechanics/pulley-system';
import { VTGraph } from '../../diagrams/mechanics/vt-graph';

import type { DiagramMode } from '../../diagrams/theme';
import type { BeamModel } from '../../engine/beam';
import type { VelocityKnot } from '../../engine/mechanics';
import type { ReactNode } from 'react';

export interface Fixture {
  title: string;
  draw: (mode: DiagramMode) => ReactNode;
}

const stackedBeam: BeamModel = {
  length: 8,
  points: [{ at: 2, force: 12 }],
  distributed: [
    { from: 0, to: 8, rate: 2 },
    { from: 3, to: 7, rate: 1.5 },
  ],
  selfWeight: 1,
};
const velocityKnots: readonly VelocityKnot[] = [
  { time: 0, velocity: 0 },
  { time: 4, velocity: 8 },
  { time: 8, velocity: 8 },
  { time: 12, velocity: -4 },
];

export const domainDiagramFixtures: Record<string, readonly Fixture[]> = {
  TieBar: [
    {
      title: 'Axial tension in a round bar',
      draw: (mode) => (
        <TieBar length={320} diameter={24} force={18} mode={mode} />
      ),
    },
  ],
  TensileSpecimen: [
    {
      title: 'Original gauge length and diameter',
      draw: (mode) => (
        <TensileSpecimen gaugeLength={50} diameter={10} mode={mode} />
      ),
    },
  ],
  StressStrainCurve: [
    {
      title: 'Mild steel and discontinuous yielding',
      draw: (mode) => <StressStrainCurve material="mild-steel" mode={mode} />,
    },
    {
      title: 'Aluminium and the 0.2% proof stress',
      draw: (mode) => <StressStrainCurve material="aluminium" mode={mode} />,
    },
    {
      title: 'Brittle cast iron',
      draw: (mode) => <StressStrainCurve material="brittle" mode={mode} />,
    },
  ],
  ParticleFBD: [
    {
      title: 'A joint held by two cables',
      draw: (mode) => (
        <ParticleFBD
          forces={[
            { label: 'T₁', angle: 150 },
            { label: 'T₂', angle: 48 },
            { label: 'W', angle: -90, magnitude: 180 },
          ]}
          mode={mode}
        />
      ),
    },
  ],
  ForcePolygon: [
    {
      title: 'Vectors with a non-zero resultant',
      draw: (mode) => (
        <ForcePolygon
          vectors={[
            { x: 120, y: 0, label: 'F₁' },
            { x: -40, y: 100, label: 'F₂' },
          ]}
          scaleInterval={40}
          mode={mode}
        />
      ),
    },
    {
      title: 'Closed triangle of forces',
      draw: (mode) => (
        <ForcePolygon
          vectors={[
            { x: 120, y: 0, label: 'F₁' },
            { x: -40, y: 100, label: 'F₂' },
            { x: -80, y: -100, label: 'F₃' },
          ]}
          mode={mode}
        />
      ),
    },
  ],
  PulleySystem: [
    {
      title: 'Changing the direction of the effort',
      draw: (mode) => <PulleySystem kind="fixed" load={200} mode={mode} />,
    },
    {
      title: 'Two rope legs supporting a movable pulley',
      draw: (mode) => <PulleySystem kind="moving" load={400} mode={mode} />,
    },
  ],
  BeamLoads: [
    {
      title: 'Supported beam with an overhang',
      draw: (mode) => (
        <BeamLoads
          model={{
            length: 6,
            supports: { a: 0, b: 4 },
            points: [{ at: 6, force: 8 }],
            distributed: [],
          }}
          showReactions={false}
          mode={mode}
        />
      ),
    },
    {
      title: 'Move a point load on a beam with stacked loads',
      draw: (mode) => (
        <BeamLoads
          model={stackedBeam}
          plots
          interactive={{ pointIndex: 0, step: 0.5 }}
          mode={mode}
        />
      ),
    },
  ],
  CompositeArea: [
    {
      title: 'Plate with a triangular extension and a circular hole',
      draw: (mode) => (
        <CompositeArea
          parts={[
            { kind: 'rectangle', x: 0, y: 0, width: 120, height: 80 },
            {
              kind: 'triangle',
              vertices: [
                { x: 120, y: 0 },
                { x: 180, y: 0 },
                { x: 120, y: 80 },
              ],
            },
            { kind: 'circle', x: 42, y: 38, radius: 18, hole: true },
          ]}
          mode={mode}
        />
      ),
    },
  ],
  VTGraph: [
    {
      title: 'Deceleration through zero velocity',
      draw: (mode) => <VTGraph knots={velocityKnots} mode={mode} />,
    },
    {
      title: 'Edit a velocity–time point',
      draw: (mode) => (
        <VTGraph
          knots={velocityKnots}
          interactive={{
            minVelocity: -8,
            maxVelocity: 12,
            velocityStep: 1,
            timeStep: 0.5,
          }}
          mode={mode}
        />
      ),
    },
  ],
  Projectile: [
    {
      title: 'Horizontal launch from a ledge',
      draw: (mode) => (
        <Projectile launch={{ height: 19.62, vx: 12, vy: 0 }} mode={mode} />
      ),
    },
    {
      title: 'Vertical launch from ground level',
      draw: (mode) => (
        <Projectile launch={{ height: 0, vx: 0, vy: 12 }} mode={mode} />
      ),
    },
  ],
  Collision: [
    {
      title: 'Head-on collision with sticking',
      draw: (mode) => (
        <Collision
          a={{ mass: 2, velocity: 4 }}
          b={{ mass: 1, velocity: -2 }}
          restitution={0}
          mode={mode}
        />
      ),
    },
    {
      title: 'Elastic collision with rebound',
      draw: (mode) => (
        <Collision
          a={{ mass: 1, velocity: 4 }}
          b={{ mass: 2, velocity: -2 }}
          restitution={1}
          mode={mode}
        />
      ),
    },
  ],
};
