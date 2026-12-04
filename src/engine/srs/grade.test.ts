import { expect, test } from 'vitest';

import { reviewGrade } from './grade';

import type { Response } from '../marking';

test('grades Again when a show-me rung discloses even one answer in a fully correct review', () => {
  const marks = {
    awarded: 2,
    max: 2,
    steps: [
      { stepId: 'first', awarded: 1 },
      { stepId: 'second', awarded: 1 },
    ],
  };
  const assisted: Response = {
    stepId: 'first',
    raw: '10 N',
    usedHints: 2,
    revealed: false,
    ms: 1000,
  };
  expect(reviewGrade(marks, [assisted], 2000)).toBe('Good');
  expect(reviewGrade(marks, [{ ...assisted, revealed: true }], 2000)).toBe(
    'Again',
  );
});
