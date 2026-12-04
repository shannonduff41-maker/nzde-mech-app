import { z } from 'zod';

import {
  checkTensileMeasurement,
  fitRowCount,
  measureTensileTrial,
  simulateTensileTrial,
  tensileMaterials,
  tensileMeasurements,
  tensileNames,
} from '../../../src/diagrams/materials/tensile-model.ts';
import { defineGenerator } from '../../../src/engine/generators/index.ts';

import type { TensileResults } from '../../../src/diagrams/materials/tensile-model.ts';

const parameters = z.strictObject({
  material: z.enum(tensileMaterials),
  seed: z.int().min(0).max(0xffff_ffff),
});
type Parameters = z.infer<typeof parameters>;

function solve({ material, seed }: Parameters): TensileResults {
  const result = measureTensileTrial(simulateTensileTrial(material, seed));
  return {
    modulus: result.modulus,
    yieldStress: result.yieldStress,
    strength: result.strength,
    elongation: result.elongation,
    reduction: result.reduction,
  };
}

function independentCheck({ material, seed }: Parameters): TensileResults {
  const trial = simulateTensileTrial(material, seed);
  const { rows, length, diameter, finalLength, finalDiameter } = trial;
  const elastic = rows.slice(0, fitRowCount);
  // Use pairwise differences in instrument units. The weights are Δx².
  let crossProducts = 0;
  let squares = 0;
  for (const [i, first] of elastic.entries()) {
    for (const second of elastic.slice(i + 1)) {
      const difference = second.extension - first.extension;
      crossProducts += difference * (second.load - first.load);
      squares += difference ** 2;
    }
  }
  const k = crossProducts / squares;
  const intercept =
    elastic.reduce(
      (sum, point) => sum + (point.load - k * point.extension),
      0,
    ) / fitRowCount;
  const conversion = 4000 / (Math.PI * diameter ** 2);
  let yieldLoad = rows[fitRowCount]?.load ?? 0;
  if (material === 'aluminium') {
    // Intersect the lines in kN and mm before converting the load to engineering stress.
    const offsetIntercept = intercept - k * 0.002 * length;
    yieldLoad = 0;
    for (const [i, first] of rows.entries()) {
      const second = rows[i + 1];
      if (!second) break;
      const m =
        (second.load - first.load) / (second.extension - first.extension);
      const b = first.load - m * first.extension;
      const intersection = (b - offsetIntercept) / (k - m);
      if (intersection >= first.extension && intersection <= second.extension) {
        yieldLoad = m * intersection + b;
        break;
      }
    }
  }
  const peak = rows.reduce((max, { load }) => Math.max(max, load), 0);
  return {
    modulus: (k * conversion * length) / 1000,
    yieldStress: yieldLoad * conversion,
    strength: peak * conversion,
    elongation: (100 * finalLength) / length - 100,
    reduction:
      (100 * (diameter - finalDiameter) * (diameter + finalDiameter)) /
      diameter ** 2,
  };
}

const responses = z.record(z.string(), z.number());

/** Run the P1-09 accuracy harness on the same measurements that the lab displays and marks. */
export const generator = defineGenerator(
  {
    id: 'tensile-trial',
    generate: (rng) => ({
      material: rng.choice(tensileMaterials),
      seed: rng.int(0, 0xffff_ffff),
    }),
    solve,
    independentCheck,
    equal: (left, right) =>
      tensileMeasurements.every(({ key }) =>
        checkTensileMeasurement(left[key], right[key], 1e-9),
      ),
    render: ({ material, seed }) => {
      const { diameter, length } = simulateTensileTrial(material, seed);
      return {
        stem: `${tensileNames[material]}. Original diameter ${String(diameter)} mm and gauge length ${String(length)} mm. Fit the measured elastic readings and analyse the specimen through fracture.`,
      };
    },
    mark: (params, input) => {
      const parsed = responses.safeParse(input);
      const expected = solve(params);
      const steps = tensileMeasurements.map(({ key, label, tolerance }) => {
        const actual = parsed.data?.[key];
        const correct =
          actual !== undefined &&
          checkTensileMeasurement(actual, expected[key], tolerance);
        return {
          stepId: key,
          max: 1,
          awarded: Number(correct),
          outcome:
            actual === undefined ? 'blank' : correct ? 'correct' : 'wrong',
          feedback: [
            correct
              ? `${label} is within tolerance.`
              : `Review ${label.toLowerCase()}.`,
          ],
        } satisfies import('../../../src/engine/marking/types.ts').StepMark;
      });
      return {
        awarded: steps.reduce((sum, step) => sum + step.awarded, 0),
        max: steps.length,
        steps,
        durationMs: 0,
      };
    },
  },
  parameters,
);
