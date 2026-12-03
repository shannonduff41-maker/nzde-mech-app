import { z } from 'zod';

import { defineGenerator } from '../../../src/engine/generators/index.ts';

import type { SketchSegment } from '../../../src/diagrams/drawing/sketch-model.ts';
import type { Generator } from '../../../src/engine/generators/index.ts';
import type { StepMark } from '../../../src/engine/marking/types.ts';

const Parameters = z.strictObject({
  rise: z.int().min(2).max(4),
  steady: z.int().min(2).max(4),
  fall: z.int().min(2).max(4),
  peak: z.int().min(2).max(8),
});
type Parameters = z.infer<typeof Parameters>;

const Point = z.strictObject({
  column: z.int().min(0).max(12),
  row: z.int().min(0).max(8),
});
const Response = z.object({
  segments: z
    .array(
      z.strictObject({
        from: Point,
        to: Point,
        line: z.literal('visible'),
      }),
    )
    .max(40),
});
type Trace = z.infer<typeof Response>;
const segment = (
  t0: number,
  v0: number,
  t1: number,
  v1: number,
): Trace['segments'][number] => ({
  from: { column: t0, row: v0 },
  to: { column: t1, row: v1 },
  line: 'visible',
});

function solve({ rise, steady, fall, peak }: Parameters): Trace {
  return {
    segments: [
      segment(0, 0, rise, peak),
      segment(rise, peak, rise + steady, peak),
      segment(rise + steady, peak, rise + steady + fall, 0),
    ],
  };
}

function canonical({ from, to }: SketchSegment) {
  return from.column <= to.column ? { from, to } : { from: to, to: from };
}

function compare(trace: Trace, expected: Trace) {
  const covered = new Set<number>();
  let extra = false;
  for (const line of trace.segments) {
    const { from, to } = canonical(line);
    const phase = expected.segments.find((model) => {
      const { column, row } = model.from;
      const run = model.to.column - column;
      const rise = model.to.row - row;
      return (
        from.column >= column &&
        to.column <= model.to.column &&
        [from, to].every(
          (point) => (point.row - row) * run === (point.column - column) * rise,
        )
      );
    });
    if (!phase || from.column === to.column) extra = true;
    else
      for (let column = from.column; column < to.column; column++)
        covered.add(column);
  }
  const phases = expected.segments.filter(({ from, to }) =>
    Array.from(
      { length: to.column - from.column },
      (_, i) => from.column + i,
    ).every((column) => covered.has(column)),
  ).length;
  return { phases, extra };
}

const definition: Generator<Parameters, Trace> = {
  id: 'vt-sketch',
  bindings: ({ rise, steady, fall, peak }) => ({ rise, steady, fall, peak }),
  generate(rng, difficulty) {
    return {
      rise: rng.int(2, 4),
      steady: rng.int(2, 4),
      fall: rng.int(2, 4),
      peak: rng.int(2, difficulty === 'intro' ? 5 : 8),
    };
  },
  solve,
  independentCheck({ rise, steady, fall, peak }) {
    const end = rise + steady + fall;
    // Work backwards from the final rest condition, then use the acceleration history.
    const startBraking = end - fall;
    const startCruise = startBraking - steady;
    const accelerations = [peak / rise, 0, -peak / fall];
    const intervals = [0, startCruise, startBraking, end];
    let velocity = 0;
    return {
      segments: accelerations.map((a, i) => {
        const start = intervals[i] ?? 0;
        const finish = intervals[i + 1] ?? end;
        const previous = velocity;
        velocity += a * (finish - start);
        return segment(
          start,
          Math.round(previous),
          finish,
          Math.round(velocity),
        );
      }),
    };
  },
  equal: (primary, independent) =>
    JSON.stringify(primary) === JSON.stringify(independent),
  render(params) {
    const { rise, steady, fall, peak } = params;
    const knots = solve(params).segments.map(({ from }) => ({
      time: from.column,
      velocity: from.row,
    }));
    knots.push({ time: rise + steady + fall, velocity: 0 });
    return {
      stem: `A trolley moves forwards on a straight guide. From rest it accelerates uniformly to ${String(peak)} m/s in ${String(rise)} s. It holds that velocity for ${String(steady)} s and then brakes uniformly to rest in ${String(fall)} s. Take forwards as positive.`,
      answerControl: {
        component: 'VelocitySketch',
        props: { columns: rise + steady + fall, rows: peak + (peak % 2) },
      },
      solutionDiagram: { component: 'mechanics/VTGraph', props: { knots } },
      modelAnswer: `At 0 s, ${String(rise)} s, ${String(rise + steady)} s and ${String(rise + steady + fall)} s, the velocities are 0 m/s, ${String(peak)} m/s, ${String(peak)} m/s and 0 m/s respectively. Join those points in time order with straight lines.`,
    };
  },
  mark(params, response) {
    const segments = Response.safeParse(response).data?.segments ?? [];
    const { phases, extra } = compare({ segments }, solve(params));
    const awardByPhase = [0, 0.5, 1, 2];
    const awarded = Math.max(
      0,
      (awardByPhase[phases] ?? 0) - (extra ? 0.5 : 0),
    );
    const flatAtRest =
      segments.length > 0 &&
      segments.every(({ from, to }) => from.row === 0 && to.row === 0);
    const feedback = flatAtRest
      ? [
          'A line at zero velocity means the trolley is stationary. The steady moving phase is a horizontal line at the stated peak velocity.',
        ]
      : [
          `${String(phases)} of 3 motion phases plotted correctly.`,
          ...(extra ? ['Check for strokes off the expected trace.'] : []),
        ];
    const outcome: StepMark['outcome'] =
      awarded === 2
        ? 'correct'
        : awarded > 0
          ? 'partial'
          : flatAtRest
            ? 'misconception'
            : segments.length
              ? 'wrong'
              : 'blank';
    return {
      awarded,
      max: 2,
      durationMs: 0,
      steps: [
        {
          stepId: 'trace',
          max: 2,
          awarded,
          outcome,
          feedback,
          ...(flatAtRest && { misconceptionId: 'vt-zero-plateau' }),
        },
      ],
    };
  },
};

export const generator = defineGenerator(definition, Parameters);
