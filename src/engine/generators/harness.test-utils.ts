import fc from 'fast-check';
import { describe, it } from 'vitest';

import {
  checkGenerated,
  checkGeneratorGolden,
  GoldenCases,
} from './accuracy.ts';
import { Difficulty } from '../../content/schema/question.ts';

import type { RegisteredGenerator } from './index.ts';

/** Register reproducible property checks and hand-verified cases for an authored generator. */
export function describeGenerator(
  gen: RegisteredGenerator & { golden: unknown },
  { seeds }: { seeds: number },
): void {
  describe(gen.id, () => {
    for (const difficulty of Difficulty.options) {
      it(`solves, independently checks, marks and renders ${String(seeds)} ${difficulty} seeds`, () => {
        fc.assert(
          fc.property(fc.integer({ min: 0, max: 0xffff_ffff }), (seed) => {
            checkGenerated(gen, seed, difficulty);
          }),
          { seed: 109, numRuns: seeds },
        );
      }, 15_000);
    }
    it('matches its hand-verified golden cases', () => {
      GoldenCases.parse(gen.golden).forEach((data, index) => {
        checkGeneratorGolden(gen, data, index);
      });
    });
  });
}
