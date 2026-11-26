import { z } from 'zod';

import { defineGenerator } from '../../../src/engine/generators/index.ts';
import { matchesRounded } from '../../../src/engine/marking/numeric-policy.ts';

import type { Generator } from '../../../src/engine/generators/index.ts';
import type {
  MarkResult,
  StepMark,
} from '../../../src/engine/marking/types.ts';

const Parameters = z
  .strictObject({
    widthMm: z.int().min(40).max(200),
    baseMm: z.int().min(20).max(60),
    legMm: z.int().min(0),
    riseMm: z.int().min(0).max(160),
  })
  .refine(
    (p) =>
      p.riseMm === 0 ? p.legMm === 0 : p.legMm > 0 && p.legMm < p.widthMm,
    'A raised leg needs a positive width smaller than the base. A plain rectangle has no leg.',
  );
type Parameters = z.infer<typeof Parameters>;

const Coordinates = z.strictObject({
  xMm: z.number(),
  yMm: z.number(),
  offsetMm: z.number(),
});
type Coordinates = z.infer<typeof Coordinates>;
const Response = Coordinates.partial();
const datumMm = 10;
const precision = 3;

function solve({ widthMm, baseMm, legMm, riseMm }: Parameters): Coordinates {
  // Split along the top of the base and take each rectangle's first moments.
  const base = widthMm * baseMm;
  const leg = legMm * riseMm;
  const xMm = ((base * widthMm) / 2 + (leg * legMm) / 2) / (base + leg);
  const yMm =
    ((base * baseMm) / 2 + leg * (baseMm + riseMm / 2)) / (base + leg);
  return { xMm, yMm, offsetMm: yMm - datumMm };
}

function independentCheck({
  widthMm,
  baseMm,
  legMm,
  riseMm,
}: Parameters): Coordinates {
  // Integrate along the counter-clockwise boundary using signed polygon cross products.
  const outline: [number, number][] = [
    [0, 0],
    [widthMm, 0],
    [widthMm, baseMm],
    [legMm, baseMm],
    [legMm, baseMm + riseMm],
    [0, baseMm + riseMm],
  ];
  let doubleArea = 0;
  let momentX = 0;
  let momentY = 0;
  for (const [index, [x, y]] of outline.entries()) {
    const [nextX, nextY] = outline[(index + 1) % outline.length] ?? [0, 0];
    const cross = x * nextY - nextX * y;
    doubleArea += cross;
    momentX += (x + nextX) * cross;
    momentY += (y + nextY) * cross;
  }
  const xMm = momentX / (3 * doubleArea);
  const yMm = momentY / (3 * doubleArea);
  return { xMm, yMm, offsetMm: yMm - datumMm };
}

function mark(p: Parameters, response: unknown): MarkResult {
  const submission = Response.safeParse(response).data;
  const expected = solve(p);
  const steps: StepMark[] = [];
  function grade(
    stepId: keyof Coordinates,
    carried?: number,
    misconception?: number,
  ) {
    const value = submission?.[stepId];
    let outcome: StepMark['outcome'] = 'wrong';
    let feedback = 'Use the area-weighted coordinates of the plate.';
    let awarded = 0;
    if (value === undefined) {
      outcome = 'blank';
      feedback = 'No coordinate submitted.';
    } else if (
      value === expected[stepId] ||
      matchesRounded(value, expected[stepId], precision)
    ) {
      outcome = 'correct';
      feedback = 'Correct.';
      awarded = 1;
    } else if (
      carried !== undefined &&
      (value === carried || matchesRounded(value, carried, precision))
    ) {
      outcome = 'follow-through';
      feedback = 'The offset is consistent with your vertical coordinate.';
      awarded = 1;
    } else if (value === misconception) {
      outcome = 'misconception';
      feedback =
        'The right edge is a boundary. Use the centres of the component rectangles.';
    }
    steps.push({ stepId, awarded, max: 1, outcome, feedback: [feedback] });
  }
  grade('xMm', undefined, p.widthMm);
  grade('yMm');
  grade(
    'offsetMm',
    submission?.yMm === undefined ? undefined : submission.yMm - datumMm,
  );
  return {
    awarded: steps.reduce((sum, step) => sum + step.awarded, 0),
    max: steps.length,
    steps,
    durationMs: 0,
  };
}

export const rectCentroid: Generator<Parameters, Coordinates> = {
  id: 'rect-centroid',
  generate(rng, difficulty) {
    const widthMm = rng.int(40, 200);
    const baseMm = rng.int(20, 60);
    return {
      widthMm,
      baseMm,
      legMm: difficulty === 'intro' ? 0 : rng.int(10, widthMm - 10),
      riseMm: difficulty === 'intro' ? 0 : rng.int(20, 160),
    };
  },
  solve,
  independentCheck,
  equal(a, b) {
    return Coordinates.keyof().options.every((key) => {
      const left = a[key];
      const right = b[key];
      return (
        Math.abs(left - right) <=
        1e-9 * Math.max(Math.abs(left), Math.abs(right))
      );
    });
  },
  render({ widthMm, baseMm, legMm, riseMm }) {
    const base = `A thin plate of uniform thickness and density has a rectangular base ${String(widthMm)} mm wide and ${String(baseMm)} mm high.`;
    const leg = riseMm
      ? ` A second rectangle ${String(legMm)} mm wide and ${String(riseMm)} mm high sits on top, with both left edges aligned.`
      : '';
    return {
      stem: `${base}${leg} Take the lower left corner of the base as the origin, with right and up positive. Find the x and y coordinates of the area centroid. Then give its signed vertical offset from a line ${String(datumMm)} mm above the origin. Give all answers in mm to three significant figures.`,
    };
  },
  mark,
};

export const generator = defineGenerator(rectCentroid, Parameters);
