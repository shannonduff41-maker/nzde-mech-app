import { cleanup, render, waitFor, within } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, expect, test } from 'vitest';

import { diagramSchemas } from './diagram-props';
import { drawingStudies } from './drawing/study-variants';
import { getDiagram } from './registry';

const forces = [{ angle: 90, magnitude: 86, label: 'P' }];
const beam = { length: 6, points: [{ at: 2, force: 4 }], distributed: [] };
const voxel = { x: 0, y: 0, z: 0 };
const figures = {
  'mechanics/VTGraph': {
    knots: [
      { time: 0, velocity: 0 },
      { time: 4, velocity: 8 },
    ],
  },
  'mechanics/Collision': {
    a: { mass: 4, velocity: 2 },
    b: { mass: 6, velocity: 0 },
    restitution: 0.6,
  },
  'mechanics/CompositeArea': {
    parts: [{ kind: 'rectangle', x: 0, y: 0, width: 120, height: 68 }],
  },
  'mechanics/ParticleFBD': { forces },
  'mechanics/ForcePolygon': { vectors: [{ x: 86, y: 50, label: 'P' }] },
  'mechanics/Projectile': { launch: { height: 12, vx: 5, vy: 0 } },
  'mechanics/PulleySystem': { kind: 'moving', load: 92 },
  'mechanics/Lever': {
    loads: [{ at: 0.5, direction: 'down', label: 'P', magnitude: 86 }],
  },
  'mechanics/StaticsPair': { forces, model: beam },
  'mechanics/BeamLoads': { model: beam },
  'materials/TensileLab': { seed: 4101 },
  'fluids/HydraulicPress': { small: 14, large: 38 },
  'fluids/DamWall': { depth: 3.5, density: 1000, showResults: false },
  'materials/AxialSection': {
    section: { shape: 'rectangle', sides: [22, 18] },
    compression: true,
    force: 12,
  },
  'materials/TieBar': { diameter: 24, length: 160, force: 9 },
  'materials/TensileSpecimen': { gaugeLength: 50, diameter: 10 },
  'materials/StressStrainCurve': { material: 'mild-steel' },
  'fluids/Manometer': {
    model: { pressure: 98_000, density: 1000 },
    showResults: false,
  },
  'fluids/Barometer': {
    liquid: 'Mercury',
    density: 13_600,
    showHeight: false,
    showPressure: false,
  },
  'fluids/TankLayers': {
    showResults: false,
    layers: [{ name: 'Water', depth: 0.7, density: 1000 }],
  },
  'electrical/Circuit': {
    netlist: {
      elements: [
        { id: 'B', kind: 'battery', from: 'a', to: 'b', label: '6 V' },
        { id: 'R', kind: 'resistor', from: 'b', to: 'a', label: '4 Ω' },
      ],
    },
  },
  'electrical/Waveform': { peak: 15, frequency: 50 },
  'electrical/MENDiagram': {},
  'electrical/GridTransmission': {},
  'thermal/HeatingCurve': {
    mass: 1,
    start: -10,
    end: 110,
    properties: {
      solidCapacity: 2110,
      liquidCapacity: 4181,
      vapourCapacity: 2010,
      fusion: 334_000,
      vaporisation: 2_257_000,
    },
  },
  'thermal/WallConduction': {
    left: 24,
    right: 6,
    layers: [{ name: 'Glass', thickness: 0.006, conductivity: 0.79 }],
  },
  'presentation/SlidePreviews': {},
  'drawing/DrawingStudy': { variant: drawingStudies[0] },
  'drawing/IsoView': { voxels: [voxel] },
  'drawing/OrthoViews': { voxels: [voxel] },
  'drawing/OrthoGrid': {},
  'drawing/IsoGrid': {},
} satisfies Record<keyof typeof diagramSchemas, unknown>;

afterEach(cleanup);

test('every authored diagram route resolves to a labelled figure', async () => {
  const entries = Object.entries(figures);
  const { container } = render(
    <>
      {entries.map(([id, props]) => {
        const registration = getDiagram(id);
        if (!registration)
          throw new Error(id + ' has no diagram registration.');
        expect(registration.schema.safeParse(props).success, id).toBe(true);
        return (
          <div key={id} data-testid={id}>
            <Suspense fallback={<p>Loading figure…</p>}>
              <registration.Component props={props} mode="high-contrast" />
            </Suspense>
          </div>
        );
      })}
    </>,
  );
  await waitFor(
    () => {
      for (const [id] of entries) {
        const figure = within(container).getByTestId(id);
        const images = within(figure).getAllByRole('img');
        expect(
          images.every((image) => image.getAttribute('aria-labelledby')),
          id,
        ).toBe(true);
      }
    },
    { timeout: 15_000 },
  );
}, 20_000);
