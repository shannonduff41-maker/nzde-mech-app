import { z } from 'zod';

import { rayCastViews } from './drawing/projections.ts';
import {
  generateSolid,
  mirror,
  Voxels,
  withoutFeature,
} from './drawing/solids.ts';
import { defineGenerator } from '../../../src/engine/generators/index.ts';

import type { Generator } from '../../../src/engine/generators/index.ts';

const alternatives = ['correct', 'mirror', 'missing', 'dashed'] as const;
const Alternative = z.enum(alternatives);
const Parameters = z.strictObject({
  voxels: Voxels,
  order: z
    .array(Alternative)
    .length(4)
    .refine((order) => new Set(order).size === 4),
});
type Parameters = z.infer<typeof Parameters>;
const ids = ['a', 'b', 'c', 'd'] as const;
const Answer = z.object({ option: z.enum(ids) });
type Answer = z.infer<typeof Answer>;

const feedback = {
  correct: 'All three views are consistent with this solid.',
  mirror:
    'The step is mirrored. Match its left or right position in the front and top views.',
  missing:
    'A tier is missing. Compare the full height and the changes of level in the front and right views.',
  dashed:
    'The extra dashed line has no corresponding edge in the orthographic views.',
};

function options({ voxels, order }: Parameters) {
  const reflected = mirror(voxels);
  const trimmed = withoutFeature(voxels);
  return order.map((kind, index) => ({
    id: ids[index] ?? 'a',
    voxels: (kind === 'mirror'
      ? reflected
      : kind === 'missing'
        ? trimmed
        : voxels
    ).map((cell) => ({ ...cell })),
    extraDash: kind === 'dashed',
  }));
}

const reconstruction: Generator<Parameters, Answer> = {
  id: 'ortho-to-iso',
  generate(rng, difficulty) {
    return {
      voxels: generateSolid(rng.fork('solid'), difficulty),
      order: rng.shuffle(alternatives),
    };
  },
  solve: ({ order }) => ({ option: ids[order.indexOf('correct')] ?? 'a' }),
  independentCheck(params) {
    const target = JSON.stringify(rayCastViews(params.voxels, true));
    const matches = options(params).filter(
      ({ voxels, extraDash }) =>
        !extraDash && JSON.stringify(rayCastViews(voxels, true)) === target,
    );
    const match = matches[0];
    if (!match || matches.length !== 1)
      throw new Error(
        'The orthographic views must identify exactly one isometric choice.',
      );
    return { option: match.id };
  },
  equal: (a, b) => a.option === b.option,
  render(params) {
    return {
      stem: 'Choose the isometric drawing that matches all three third-angle views.',
      diagram: {
        component: 'drawing/OrthoViews',
        props: { voxels: params.voxels, showHidden: true, compact: true },
      },
      answerControl: {
        component: 'IsoOptions',
        props: { options: options(params) },
      },
      solutionDiagram: {
        component: 'drawing/IsoView',
        props: { voxels: params.voxels, compact: true },
      },
      modelAnswer: `Option ${reconstruction.solve(params).option.toUpperCase()}`,
    };
  },
  mark({ order }, response) {
    const answer = Answer.safeParse(response).data;
    const kind = answer && order[ids.indexOf(answer.option)];
    const awarded = Number(kind === 'correct');
    return {
      awarded,
      max: 1,
      durationMs: 0,
      steps: [
        {
          stepId: 'solid',
          awarded,
          max: 1,
          outcome: awarded ? 'correct' : kind ? 'wrong' : 'blank',
          feedback: [
            kind ? feedback[kind] : 'Choose one of the four isometric views.',
          ],
        },
      ],
    };
  },
};

export const generator = defineGenerator(reconstruction, Parameters);
