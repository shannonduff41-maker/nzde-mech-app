import { z } from 'zod';

import { defineGenerator } from '../../../src/engine/generators/index.ts';

import type { StepMark } from '../../../src/engine/marking/types.ts';

const Parameters = z.strictObject({ turn: z.int().min(0).max(2) });
const Point = z.strictObject({
  column: z.int().min(0).max(6),
  row: z.int().min(0).max(6),
});
const Drawing = z.strictObject({
  segments: z
    .array(
      z.strictObject({ from: Point, to: Point, line: z.literal('visible') }),
    )
    .max(49 * 48),
});
type Drawing = z.infer<typeof Drawing>;
type Parameters = z.infer<typeof Parameters>;
type Segment = Drawing['segments'][number];

const knot = { column: 3, row: 3 };
const layout = [
  'The cords run right, diagonally up and left at 45°, and straight down.',
  'The cords run straight up, diagonally down and left at 45°, and right.',
  'The cords run left, diagonally down and right at 45°, and straight up.',
];
const baseAngles = [0, 135, 270];

function directions({ turn }: Parameters) {
  return baseAngles.map((angle) => (angle + turn * 90) % 360);
}

function arrow(dx: number, dy: number): Segment {
  return {
    from: knot,
    to: { column: knot.column + dx, row: knot.row + dy },
    line: 'visible',
  };
}

function solve(p: Parameters): Drawing {
  return {
    segments: directions(p).map((angle) => {
      const radians = (angle * Math.PI) / 180;
      return arrow(
        2 * Math.round(Math.cos(radians)),
        2 * Math.round(Math.sin(radians)),
      );
    }),
  };
}

function independentCheck({ turn }: Parameters): Drawing {
  // Rotate lattice offsets by a quarter turn without trigonometry.
  const offsets = [
    [2, 0],
    [-2, 2],
    [0, -2],
  ];
  return {
    segments: offsets.map(([column = 0, row = 0]) => {
      if (turn === 0) return arrow(column, row);
      if (turn === 1) return arrow(-row, column);
      return arrow(-column, -row);
    }),
  };
}

function mark(p: Parameters, raw: unknown) {
  const drawn = Drawing.safeParse(raw).data?.segments ?? [];
  const expected = solve(p).segments;
  const valid = new Set<Segment>();
  let reversed = false;
  for (const { from, to } of drawn) {
    const dx = to.column - from.column;
    const dy = to.row - from.row;
    const anchored = from.column === knot.column && from.row === knot.row;
    for (const model of expected) {
      const x = model.to.column - knot.column;
      const y = model.to.row - knot.row;
      if (x * dy !== y * dx) continue;
      const dot = x * dx + y * dy;
      if (anchored && dot > 0) valid.add(model);
      if (to.column === knot.column && to.row === knot.row && dot < 0)
        reversed = true;
    }
  }
  const extra = drawn.length - valid.size;
  const awarded = Math.max(0, valid.size - extra);
  const outcome: StepMark['outcome'] =
    awarded === 3
      ? 'correct'
      : awarded > 0
        ? 'partial'
        : reversed
          ? 'misconception'
          : drawn.length
            ? 'wrong'
            : 'blank';
  const message = reversed
    ? 'A taut cord pulls away from the knot. Start the arrows at the knot.'
    : `${String(valid.size)} of 3 cord directions drawn from the knot. Extra arrows reduce the score.`;
  return {
    awarded,
    max: 3,
    durationMs: 0,
    steps: [
      {
        stepId: 'arrows',
        awarded,
        max: 3,
        outcome,
        feedback: [message],
        ...(outcome === 'misconception' && {
          misconceptionId: 'fbd-inward-arrows',
        }),
      },
    ],
  };
}

export const generator = defineGenerator(
  {
    id: 'fbd-build',
    generate: (rng) => ({ turn: rng.int(0, 2) }),
    solve,
    independentCheck,
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    bindings: ({ turn }) => ({ layout: layout[turn] ?? '' }),
    render(p) {
      return {
        stem: `Three taut cords hold a knot on a horizontal table. ${layout[p.turn] ?? ''} Draw the horizontal forces on the knot viewed from above.`,
        answerControl: {
          component: 'ForceSketch',
          props: { columns: 6, rows: 6 },
        },
        solutionDiagram: {
          component: 'mechanics/ParticleFBD',
          props: {
            forces: directions(p).map((angle, i) => ({
              label: `T${String(i + 1)}`,
              angle,
            })),
          },
        },
      };
    },
    mark,
  },
  Parameters,
);
