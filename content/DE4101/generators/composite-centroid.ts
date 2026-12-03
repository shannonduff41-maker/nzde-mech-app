import { z } from 'zod';

import { defineGenerator } from '../../../src/engine/generators/index.ts';
import { matchesRounded } from '../../../src/engine/marking/numeric-policy.ts';

import type { StepMark } from '../../../src/engine/marking/types.ts';

const Parameters = z
  .strictObject({
    width: z.int().min(110).max(180).multipleOf(2),
    height: z.int().min(85).max(130),
    radius: z.int().min(8).max(14),
    holeX: z.int().min(30).max(90),
    holeY: z.int().min(50).max(65),
    base: z.int().min(24).max(42),
    rise: z.int().min(18).max(34),
    triangle: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  })
  .refine(
    ({ width, holeX, triangle }) =>
      triangle === 0 ? holeX * 2 === width : holeX <= 45,
    'The circular hole must be on the centreline for the symmetric profile.',
  );

type Parameters = z.infer<typeof Parameters>;
type Vertex = readonly [x: number, y: number];

const Coordinates = z.strictObject({ x: z.number(), y: z.number() });
const Response = Coordinates.partial();
type Coordinates = z.infer<typeof Coordinates>;

function solve(p: Parameters): Coordinates {
  const rectangle = p.width * p.height;
  const circle = Math.PI * p.radius ** 2;
  const triangle = ((p.triangle === 0 ? -2 : p.triangle) * p.base * p.rise) / 2;
  const xRightAngle = p.triangle === 1 ? p.width : 0;
  const net = rectangle - circle + triangle;
  return {
    x:
      p.triangle === 0
        ? p.width / 2
        : (rectangle * (p.width / 2) -
            circle * p.holeX +
            triangle * (xRightAngle + p.base / 3)) /
          net,
    y:
      (rectangle * (p.height / 2) -
        circle * p.holeY +
        triangle * (p.rise / 3)) /
      net,
  };
}

function polygonMoments(vertices: readonly Vertex[]) {
  let twiceArea = 0;
  let sixMomentX = 0;
  let sixMomentY = 0;
  let [x, y] = vertices.at(-1) ?? [0, 0];
  for (const [nextX, nextY] of vertices) {
    const cross = x * nextY - nextX * y;
    twiceArea += cross;
    sixMomentX += (x + nextX) * cross;
    sixMomentY += (y + nextY) * cross;
    [x, y] = [nextX, nextY];
  }
  return { twiceArea, sixMomentX, sixMomentY };
}

const sides = 64;
const wedge = (2 * Math.PI) / sides;
// An equal-area regular polygon also has the circle's first moments by symmetry.
const equalAreaScale = Math.sqrt(wedge / Math.sin(wedge));

function triangleFeature({ triangle }: Parameters) {
  if (triangle === 0)
    return 'Two equal triangles are cut from the lower corners.';
  return triangle < 0
    ? 'One triangle is cut from the bottom left corner.'
    : 'One triangle extends rightwards from the bottom right corner.';
}

function independentCheck(p: Parameters): Coordinates {
  const top: Vertex[] = [
    [p.width, p.height],
    [0, p.height],
  ];
  const outline: Vertex[] =
    p.triangle === 0
      ? [
          [p.base, 0],
          [p.width - p.base, 0],
          [p.width, p.rise],
          ...top,
          [0, p.rise],
        ]
      : p.triangle < 0
        ? [[p.base, 0], [p.width, 0], ...top, [0, p.rise]]
        : [
            [0, 0],
            [p.width + p.triangle * p.base, 0],
            ...(p.triangle === 1 ? [[p.width, p.rise] satisfies Vertex] : []),
            ...top,
          ];
  const outside = polygonMoments(outline);
  // Trace the hole clockwise so its signed area and first moments subtract.
  const hole = polygonMoments(
    Array.from({ length: sides }, (_, i): Vertex => [
      p.holeX + p.radius * equalAreaScale * Math.cos(-i * wedge),
      p.holeY + p.radius * equalAreaScale * Math.sin(-i * wedge),
    ]),
  );
  const denominator = 3 * (outside.twiceArea + hole.twiceArea);
  return {
    x: (outside.sixMomentX + hole.sixMomentX) / denominator,
    y: (outside.sixMomentY + hole.sixMomentY) / denominator,
  };
}

function mark(p: Parameters, response: unknown) {
  const actual = Response.safeParse(response).data;
  const expected = solve(p);
  const steps = Coordinates.keyof().options.map((stepId): StepMark => {
    const value = actual?.[stepId];
    const correct =
      value !== undefined && matchesRounded(value, expected[stepId], 3);
    return {
      stepId,
      awarded: Number(correct),
      max: 1,
      outcome: correct ? 'correct' : value === undefined ? 'blank' : 'wrong',
      feedback: [
        correct ? 'Correct.' : 'Use signed first moments about the given axes.',
      ],
    };
  });
  return {
    steps,
    awarded: steps.reduce((total, step) => total + step.awarded, 0),
    max: 2,
    durationMs: 0,
  };
}

export const generator = defineGenerator(
  {
    id: 'composite-centroid',
    generate(rng, difficulty): Parameters {
      const width = 2 * rng.int(55, 90);
      const triangle =
        difficulty === 'intro'
          ? 0
          : rng.choice<Parameters['triangle']>([-1, 0, 1]);
      return {
        width,
        height: rng.int(85, 130),
        radius: rng.int(8, 14),
        holeX: triangle === 0 ? width / 2 : rng.int(30, 45),
        holeY: rng.int(50, 65),
        base: rng.int(24, 42),
        rise: rng.int(18, 34),
        triangle,
      };
    },
    bindings: (p) => ({ ...p, feature: triangleFeature(p) }),
    solve,
    independentCheck,
    equal(a, b) {
      return Coordinates.keyof().options.every(
        (key) => Math.abs(a[key] - b[key]) <= 1e-9 * Math.abs(a[key]),
      );
    },
    render(p) {
      const corner = p.triangle === 1 ? p.width : 0;
      const primary = {
        kind: 'triangle',
        hole: p.triangle !== 1,
        vertices: [
          { x: corner, y: 0 },
          { x: corner + p.base, y: 0 },
          { x: corner, y: p.rise },
        ],
      };
      const mirror = {
        kind: 'triangle',
        hole: true,
        vertices: [
          { x: p.width, y: 0 },
          { x: p.width - p.base, y: 0 },
          { x: p.width, y: p.rise },
        ],
      };
      return {
        stem: `A ${String(p.width)} mm by ${String(p.height)} mm plate has a circular hole of radius ${String(p.radius)} mm centred at (${String(p.holeX)}, ${String(p.holeY)}) mm. ${triangleFeature(p)} Each triangle has a horizontal base of ${String(p.base)} mm and a vertical rise of ${String(p.rise)} mm. Find the centroid from the original lower left corner, with right and up positive.`,
        diagram: {
          component: 'mechanics/CompositeArea',
          props: {
            showCentroid: false,
            showDimensions: true,
            parts: [
              {
                kind: 'rectangle',
                x: 0,
                y: 0,
                width: p.width,
                height: p.height,
              },
              {
                kind: 'circle',
                hole: true,
                x: p.holeX,
                y: p.holeY,
                radius: p.radius,
              },
              primary,
              ...(p.triangle === 0 ? [mirror] : []),
            ],
          },
        },
      };
    },
    mark,
  },
  Parameters,
);
