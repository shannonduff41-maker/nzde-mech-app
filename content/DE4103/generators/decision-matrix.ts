import { z } from 'zod';

import { defineGenerator } from '../../../src/engine/generators/index.ts';
import { matchesRounded } from '../../../src/engine/marking/numeric-policy.ts';

import type { Generator } from '../../../src/engine/generators/index.ts';
import type { StepMark } from '../../../src/engine/marking/types.ts';

const weights = {
  access: [7, 3, 2],
  setup: [2, 8, 3],
  upkeep: [3, 2, 9],
} satisfies Record<string, [number, number, number]>;

const Parameters = z.strictObject({
  priority: z.enum(['access', 'setup', 'upkeep']),
  rotation: z.int().min(0).max(2),
});
type Parameters = z.infer<typeof Parameters>;

const scores = [
  { access: 5, setup: 2, upkeep: 3 },
  { access: 3, setup: 5, upkeep: 2 },
  { access: 2, setup: 3, upkeep: 5 },
] satisfies [Ratings, Ratings, Ratings];

type Ratings = { access: number; setup: number; upkeep: number };

const Answer = z.strictObject({
  access: z.number(),
  setup: z.number(),
  upkeep: z.number(),
  a: z.number(),
  b: z.number(),
  c: z.number(),
  winner: z.number(),
});
type Answer = z.infer<typeof Answer>;
const Response = Answer.partial();
const fields = Answer.keyof().options;

function scoreRows(rotation: number): [Ratings, Ratings, Ratings] {
  const [first, second, third] = scores;
  if (rotation === 1) return [third, first, second];
  if (rotation === 2) return [second, third, first];
  return [first, second, third];
}

function bindings({ priority, rotation }: Parameters) {
  const [wa, ws, wu] = weights[priority];
  const [a, b, c] = scoreRows(rotation);
  return {
    wa,
    ws,
    wu,
    aa: a.access,
    as: a.setup,
    au: a.upkeep,
    ba: b.access,
    bs: b.setup,
    bu: b.upkeep,
    ca: c.access,
    cs: c.setup,
    cu: c.upkeep,
  };
}

function solve({ priority, rotation }: Parameters): Answer {
  const [wa, ws, wu] = weights[priority];
  const total = wa + ws + wu;
  const score = ({ access, setup, upkeep }: Ratings) =>
    (wa * access + ws * setup + wu * upkeep) / total;
  const [optionA, optionB, optionC] = scoreRows(rotation);
  const a = score(optionA);
  const b = score(optionB);
  const c = score(optionC);
  return {
    access: wa / total,
    setup: ws / total,
    upkeep: wu / total,
    a,
    b,
    c,
    winner: [a, b, c].indexOf(Math.max(a, b, c)) + 1,
  };
}

function independentCheck({ priority, rotation }: Parameters): Answer {
  // Expand the criteria into weighted ballots and count points by addition.
  // Rank the integer ballots before rescaling, so division cannot affect the winner.
  const [accessWeight, setupWeight, upkeepWeight] = weights[priority];
  const ballots = [
    ...Array<'access'>(accessWeight).fill('access'),
    ...Array<'setup'>(setupWeight).fill('setup'),
    ...Array<'upkeep'>(upkeepWeight).fill('upkeep'),
  ];
  const [optionA, optionB, optionC] = scoreRows(rotation);
  let a = 0;
  let b = 0;
  let c = 0;
  const count = { access: 0, setup: 0, upkeep: 0 };
  for (const criterion of ballots) {
    a += optionA[criterion];
    b += optionB[criterion];
    c += optionC[criterion];
    count[criterion]++;
  }
  const winner = a >= b && a >= c ? 1 : b >= c ? 2 : 3;
  return {
    access: count.access / ballots.length,
    setup: count.setup / ballots.length,
    upkeep: count.upkeep / ballots.length,
    a: a / ballots.length,
    b: b / ballots.length,
    c: c / ballots.length,
    winner,
  };
}

function mark(params: Parameters, response: unknown) {
  const expected = solve(params);
  const submitted = Response.safeParse(response).data;
  const [wa, ws, wu] = weights[params.priority];
  const [a, b, c] = scoreRows(params.rotation);
  const rows = { a, b, c };
  const steps = fields.map((key): StepMark => {
    const value = submitted?.[key];
    const weightField = key === 'access' || key === 'setup' || key === 'upkeep';
    const matches = (target: number) =>
      value !== undefined &&
      (Math.abs(value - target) <= (weightField ? 0.0005 : 1e-9) ||
        (!weightField && key !== 'winner' && matchesRounded(value, target, 3)));
    const row =
      key === 'a' || key === 'b' || key === 'c' ? rows[key] : undefined;
    const carried =
      row &&
      submitted?.access !== undefined &&
      submitted.setup !== undefined &&
      submitted.upkeep !== undefined
        ? submitted.access * row.access +
          submitted.setup * row.setup +
          submitted.upkeep * row.upkeep
        : key === 'winner' &&
            submitted?.a !== undefined &&
            submitted.b !== undefined &&
            submitted.c !== undefined
          ? [submitted.a, submitted.b, submitted.c].indexOf(
              Math.max(submitted.a, submitted.b, submitted.c),
            ) + 1
          : undefined;
    const outcome =
      value === undefined
        ? 'blank'
        : matches(expected[key])
          ? 'correct'
          : carried !== undefined && matches(carried)
            ? 'follow-through'
            : row && matches(wa * row.access + ws * row.setup + wu * row.upkeep)
              ? 'misconception'
              : 'wrong';
    return {
      stepId: key,
      awarded: outcome === 'correct' || outcome === 'follow-through' ? 1 : 0,
      max: 1,
      outcome,
      feedback: [
        outcome === 'correct'
          ? 'Correct.'
          : outcome === 'follow-through'
            ? 'The answer is consistent with your earlier values.'
            : 'Use the weights as shares of their sum, then compare weighted totals.',
      ],
    };
  });
  return {
    steps,
    max: steps.length,
    awarded: steps.reduce((sum, { awarded }) => sum + awarded, 0),
    durationMs: 0,
  };
}

const matrix: Generator<Parameters, Answer> = {
  id: 'decision-matrix',
  generate(rng) {
    return {
      priority: rng.choice(Parameters.shape.priority.options),
      rotation: rng.int(0, 2),
    };
  },
  bindings,
  solve,
  independentCheck,
  equal: (a, b) => fields.every((key) => Math.abs(a[key] - b[key]) <= 1e-9),
  render(params) {
    const { wa, ws, wu, aa, as, au, ba, bs, bu, ca, cs, cu } = bindings(params);
    return {
      stem: `Relative weights for access, setup and upkeep are ${[wa, ws, wu].join(', ')}. Ratings in criterion order are A (${[aa, as, au].join(', ')}), B (${[ba, bs, bu].join(', ')}) and C (${[ca, cs, cu].join(', ')}).`,
    };
  },
  mark,
};

export const generator = defineGenerator(matrix, Parameters);
