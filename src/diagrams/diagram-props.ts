import { z } from '../content/schema/zod-browser.ts';

const number = z.number();
const positive = number.positive();
const text = z.string().min(1);
const sliderRange = z
  .strictObject({ min: positive, max: positive, step: positive })
  .refine(
    ({ min, max }) => min < max,
    'The slider maximum must exceed its minimum.',
  );
const bool = z.boolean().optional();
const point = z.strictObject({ x: number, y: number });
const velocity = z.strictObject({
  time: number.nonnegative(),
  velocity: number,
});
const mass = z.strictObject({ mass: positive, velocity: number });
const fluid = z.strictObject({ depth: positive, density: positive });
const voxels = z.array(point.extend({ z: z.int() })).min(1);
const gridPoint = z.strictObject({
  column: z.int().nonnegative(),
  row: z.int().nonnegative(),
});
const segments = z.array(
  z.strictObject({
    from: gridPoint,
    to: gridPoint,
    line: z.enum(['visible', 'hidden', 'centre']),
  }),
);
const grid = z.strictObject({
  columns: z.int().min(1).max(30).optional(),
  rows: z.int().min(1).max(30).optional(),
  title: text.optional(),
  segments: segments.optional(),
  reference: segments.optional(),
});
const area = z.discriminatedUnion('kind', [
  point.extend({
    kind: z.literal('rectangle'),
    width: positive,
    height: positive,
    hole: bool,
  }),
  point.extend({ kind: z.literal('circle'), radius: positive, hole: bool }),
  z.strictObject({
    kind: z.literal('triangle'),
    vertices: z.tuple([point, point, point]),
    hole: bool,
  }),
]);

const particleForces = z
  .array(
    z.strictObject({
      label: text,
      angle: number,
      magnitude: number.nonnegative().optional(),
      schematic: bool,
    }),
  )
  .min(1);

const beamModel = z
  .strictObject({
    length: positive,
    supports: z.strictObject({ a: number, b: number }).optional(),
    points: z.array(z.strictObject({ at: number, force: number })),
    distributed: z.array(
      z.strictObject({ from: number, to: number, rate: number }),
    ),
    selfWeight: number.optional(),
  })
  .refine(
    ({ supports, length }) =>
      !supports ||
      (supports.a >= 0 && supports.b > supports.a && supports.b <= length),
    {
      path: ['supports'],
      message: 'Place the left and right supports in order on the beam.',
    },
  );

export const diagramSchemas = {
  'mechanics/VTGraph': z
    .strictObject({
      knots: z
        .array(velocity)
        .min(2)
        .refine(
          (knots) =>
            knots.every(
              (knot, i) => i === 0 || knot.time > (knots[i - 1]?.time ?? 0),
            ),
          'Times must be strictly increasing.',
        ),
      interactive: z
        .strictObject({
          minVelocity: number,
          maxVelocity: number,
          velocityStep: positive,
          timeStep: positive.optional(),
        })
        .refine(({ minVelocity, maxVelocity }) => maxVelocity > minVelocity)
        .optional(),
    })
    .refine(
      ({ knots, interactive }) =>
        !interactive ||
        knots.every(
          ({ velocity }) =>
            velocity >= interactive.minVelocity &&
            velocity <= interactive.maxVelocity,
        ),
      {
        path: ['interactive'],
        message: 'The velocity range must include every knot.',
      },
    ),
  'mechanics/Collision': z.strictObject({
    a: mass,
    b: mass,
    restitution: number.min(0).max(1),
  }),
  'mechanics/CompositeArea': z.strictObject({
    parts: z.array(area).min(1),
    showCentroid: bool,
    showDimensions: bool,
  }),
  'mechanics/ParticleFBD': z.strictObject({
    forces: particleForces,
  }),
  'mechanics/ForcePolygon': z.strictObject({
    vectors: z.array(point.extend({ label: text })).min(1),
    scaleInterval: positive.optional(),
  }),
  'mechanics/Projectile': z.strictObject({
    launch: z.strictObject({
      height: number.nonnegative(),
      vx: number,
      vy: number,
      gravity: positive.optional(),
    }),
  }),
  'mechanics/PulleySystem': z.strictObject({
    kind: z.enum(['fixed', 'moving']),
    load: positive,
    showTension: bool,
  }),
  'mechanics/Lever': z.strictObject({
    pivot: bool,
    loads: z
      .array(
        z.strictObject({
          at: number.nonnegative(),
          direction: z.enum(['up', 'down']),
          label: text,
          magnitude: positive.optional(),
        }),
      )
      .min(1),
  }),
  'mechanics/StaticsPair': z.strictObject({
    forces: particleForces,
    model: beamModel,
  }),
  'mechanics/BeamLoads': z.strictObject({
    model: beamModel,
    plots: bool,
    showReactions: bool,
    showLoadStations: bool,
    pointLabelsAbove: bool,
    interactive: z
      .strictObject({
        pointIndex: z.int().nonnegative(),
        step: positive.optional(),
      })
      .optional(),
  }),
  'materials/TensileLab': z.strictObject({
    seed: z.int().min(0).max(0xffffffff),
  }),
  'fluids/HydraulicPress': z.strictObject({ small: positive, large: positive }),
  'fluids/DamWall': z.strictObject({
    depth: positive,
    density: positive,
    showResults: bool,
  }),
  'materials/AxialSection': z.strictObject({
    section: z.discriminatedUnion('shape', [
      z.strictObject({
        shape: z.literal('rectangle'),
        sides: z.tuple([positive, positive]).optional(),
      }),
      z.strictObject({
        shape: z.literal('annulus'),
        diameters: z.tuple([positive, positive]),
      }),
    ]),
    compression: z.boolean(),
    force: positive.optional(),
  }),
  'materials/TieBar': z.strictObject({
    length: positive,
    diameter: positive,
    force: number,
  }),
  'materials/TensileSpecimen': z.strictObject({
    gaugeLength: positive,
    diameter: positive,
  }),
  'materials/StressStrainCurve': z.strictObject({
    quiz: bool,
    material: z.enum(['mild-steel', 'aluminium', 'brittle']),
  }),
  'fluids/Manometer': z.strictObject({
    kind: z.enum(['u-tube', 'bulb']).optional(),
    showResults: bool,
    model: z.strictObject({
      pressure: number,
      reference: number.optional(),
      density: positive,
      leftLiquid: fluid.optional(),
      angle: positive.max(90).optional(),
      areaRatio: positive.optional(),
    }),
  }),
  'fluids/Barometer': z.strictObject({
    density: positive,
    atmosphere: positive.optional(),
    vapourPressure: number.nonnegative().optional(),
    liquid: text,
    showHeight: bool,
    showPressure: bool,
  }),
  'fluids/TankLayers': z.strictObject({
    layers: z.array(fluid.extend({ name: text })).min(1),
    showResults: bool,
  }),
  'electrical/Circuit': z.strictObject({
    netlist: z.strictObject({
      elements: z
        .array(
          z.strictObject({
            id: text,
            kind: z.enum([
              'cell',
              'battery',
              'resistor',
              'lamp',
              'switch',
              'ammeter',
              'voltmeter',
              'ac',
              'fuse',
              'rcd',
            ]),
            from: text,
            to: text,
            label: text.optional(),
            closed: bool,
          }),
        )
        .min(1),
      terminals: z.tuple([text, text]).optional(),
    }),
    title: text.optional(),
    interactive: z
      .strictObject({
        supply: positive,
        resistances: z.record(text, positive),
        vary: text,
        min: positive,
        max: positive,
        step: positive,
      })
      .refine(
        ({ resistances, vary, min, max }) => {
          const start = resistances[vary];
          return (
            start !== undefined && min < max && start >= min && start <= max
          );
        },
        {
          path: ['vary'],
          message:
            'The varied resistor needs a starting value inside the slider range.',
        },
      )
      .optional(),
  }),
  'electrical/Waveform': z
    .strictObject({
      peak: positive,
      frequency: positive,
      showResults: bool,
      interactive: z
        .strictObject({ peak: sliderRange, frequency: sliderRange })
        .optional(),
    })
    .refine(
      ({ peak, frequency, interactive }) =>
        !interactive ||
        (peak >= interactive.peak.min &&
          peak <= interactive.peak.max &&
          frequency >= interactive.frequency.min &&
          frequency <= interactive.frequency.max),
      {
        path: ['interactive'],
        message: 'The slider ranges must include the starting values.',
      },
    ),
  'electrical/MENDiagram': z.strictObject({
    showFault: bool,
    interactive: bool,
  }),
  'electrical/GridTransmission': z.strictObject({
    interactive: z
      .strictObject({
        power: positive,
        resistance: positive,
        voltage: sliderRange
          .extend({ initial: positive })
          .refine(
            ({ initial, min, max }) => initial >= min && initial <= max,
            'The slider range must include the starting voltage.',
          ),
      })
      .optional(),
  }),
  'thermal/HeatingCurve': z.strictObject({
    mass: positive,
    start: number,
    end: number,
    properties: z.strictObject({
      solidCapacity: positive,
      liquidCapacity: positive,
      vapourCapacity: positive,
      fusion: positive,
      vaporisation: positive,
    }),
    interactive: sliderRange
      .extend({ initial: positive })
      .refine(
        ({ initial, min, max }) => initial >= min && initial <= max,
        'The power range must include the starting power.',
      )
      .optional(),
  }),
  'thermal/WallConduction': z
    .strictObject({
      layers: z
        .array(
          z.strictObject({
            name: text,
            thickness: positive,
            conductivity: positive,
          }),
        )
        .min(1),
      left: number,
      right: number,
      interactive: z
        .strictObject({
          layer: z.int().nonnegative(),
          thickness: sliderRange,
          conductivity: sliderRange,
          area: positive,
        })
        .optional(),
    })
    .refine(({ layers, interactive }) => {
      if (!interactive) return true;
      const layer = layers[interactive.layer];
      if (!layer) return false;
      const millimetres = layer.thickness * 1000;
      return (
        millimetres >= interactive.thickness.min &&
        millimetres <= interactive.thickness.max &&
        layer.conductivity >= interactive.conductivity.min &&
        layer.conductivity <= interactive.conductivity.max
      );
    }, 'Select a wall layer whose starting thickness and conductivity are within the slider ranges.'),
  'drawing/IsoView': z.strictObject({
    voxels,
    millimetresPerUnit: positive.optional(),
    title: text.optional(),
    showHeights: bool,
    heightTableOpen: bool,
    compact: bool,
  }),
  'drawing/OrthoViews': z.strictObject({
    voxels,
    millimetresPerUnit: positive.optional(),
    showHidden: bool,
    compact: bool,
  }),
  'drawing/OrthoGrid': grid,
  'drawing/IsoGrid': grid,
};

const schemas = new Map<string, z.ZodType>(Object.entries(diagramSchemas));

/** Find the authored props schema without loading a React component. */
export function getDiagramSchema(id: string) {
  return schemas.get(id);
}
