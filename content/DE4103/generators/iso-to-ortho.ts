import { z } from 'zod';

import {
  projectViews,
  rayCastViews,
  views,
  ViewResponses,
} from './drawing/projections.ts';
import { bounds, generateSolid, Voxels } from './drawing/solids.ts';
import { sketchKey } from '../../../src/diagrams/drawing/sketch-model.ts';
import { defineGenerator } from '../../../src/engine/generators/index.ts';

import type {
  SketchLine,
  SketchSegment,
} from '../../../src/diagrams/drawing/sketch-model.ts';
import type { Generator } from '../../../src/engine/generators/index.ts';
import type { StepMark } from '../../../src/engine/marking/types.ts';

const Parameters = z.strictObject({ voxels: Voxels, showHidden: z.boolean() });
type Parameters = z.infer<typeof Parameters>;

function compare(
  actual: SketchSegment[],
  expected: SketchSegment[],
  showHidden: boolean,
) {
  const wanted = new Map(expected.map((edge) => [sketchKey(edge), edge.line]));
  const drawn = new Map<string, Set<SketchLine>>();
  let invalid = 0;
  for (const { from, to, line } of actual) {
    if (line === 'hidden' && !showHidden) continue;
    const dc = to.column - from.column;
    const dr = to.row - from.row;
    if ((dc === 0) === (dr === 0)) {
      invalid++;
      continue;
    }
    const length = Math.abs(dc || dr);
    for (let i = 0; i < length; i++) {
      const point = (n: number) => ({
        column: from.column + n * Math.sign(dc),
        row: from.row + n * Math.sign(dr),
      });
      const key = sketchKey({ from: point(i), to: point(i + 1) });
      const lines = drawn.get(key) ?? new Set<SketchLine>();
      lines.add(line);
      drawn.set(key, lines);
    }
  }
  const missing = [...wanted.keys()].filter((key) => !drawn.has(key)).length;
  const extra =
    [...drawn.keys()].filter((key) => !wanted.has(key)).length + invalid;
  const mistyped = [...drawn].filter(([key, types]) => {
    const line = wanted.get(key);
    return line && (types.size !== 1 || !types.has(line));
  }).length;
  return { missing, extra, mistyped };
}

const projection: Generator<Parameters, ViewResponses> = {
  id: 'iso-to-ortho',
  generate(rng, difficulty) {
    return {
      voxels: generateSolid(rng, difficulty),
      showHidden: difficulty === 'exam' || difficulty === 'stretch',
    };
  },
  solve: ({ voxels, showHidden }) => projectViews(voxels, showHidden),
  independentCheck: ({ voxels, showHidden }) =>
    rayCastViews(voxels, showHidden),
  equal: (primary, independent) =>
    JSON.stringify(primary) === JSON.stringify(independent),
  render({ voxels, showHidden }) {
    const { width, depth, height } = bounds(voxels);
    return {
      stem: 'Draw the three third-angle views of the stepped block.',
      diagram: {
        component: 'drawing/IsoView',
        props: { voxels, showHeights: true, compact: true },
      },
      answerControl: {
        component: 'OrthoSketch',
        props: { width, depth, height, showHidden },
      },
      solutionDiagram: {
        component: 'drawing/OrthoViews',
        props: { voxels, showHidden, compact: true },
      },
      modelAnswer: showHidden
        ? 'Use continuous lines for visible edges and dashes for hidden edges. A visible edge takes precedence where they coincide.'
        : 'Show the visible outline and every visible change of surface depth.',
    };
  },
  mark({ voxels, showHidden }, response) {
    const exact = projectViews(voxels, showHidden);
    const submitted = ViewResponses.partial().safeParse(response).data;
    const steps = views.map((view): StepMark => {
      const actual = submitted?.[view] ?? [];
      const { missing, extra, mistyped } = compare(
        actual,
        exact[view],
        showHidden,
      );
      const difference = missing + extra + mistyped;
      const awarded = difference === 0 ? 1 : difference === 1 ? 0.5 : 0;
      const name = view.charAt(0).toUpperCase() + view.slice(1);
      return {
        stepId: view,
        awarded,
        max: 1,
        outcome:
          awarded === 1
            ? 'correct'
            : awarded
              ? 'partial'
              : actual.length
                ? 'wrong'
                : 'blank',
        feedback: [
          `${name}: ${String(awarded)}/1. ${difference ? `${String(missing)} missing, ${String(extra)} extra and ${String(mistyped)} with the wrong line type (unit segments).` : 'All edges match.'}`,
        ],
      };
    });
    return {
      steps,
      awarded: steps.reduce((total, step) => total + step.awarded, 0),
      max: 3,
      durationMs: 0,
    };
  },
};

export const generator = defineGenerator(projection, Parameters);
