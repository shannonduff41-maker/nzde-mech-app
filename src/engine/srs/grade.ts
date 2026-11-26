import { normaliseBlank } from '../marking/objective';

import type { MarkResult, Response } from '../marking';

export const reviewGrades = ['Again', 'Hard', 'Good', 'Easy'] as const;
export type ReviewGrade = (typeof reviewGrades)[number];

const quickMsPerMark = 30_000;

/** Convert recalled marks to a grade. A revealed step provides no recall evidence. */
export function reviewGrade(
  result: Pick<MarkResult, 'awarded' | 'max'> & {
    steps: readonly Pick<MarkResult['steps'][number], 'awarded' | 'stepId'>[];
  },
  responses: readonly Response[],
  elapsedMs: number,
): ReviewGrade {
  const byStep = new Map(
    responses.map((response) => [response.stepId, response]),
  );
  const recalled = result.steps.filter(
    ({ stepId }) => !byStep.get(stepId)?.revealed,
  );
  if (!recalled.some(({ awarded }) => awarded > 0)) return 'Again';
  if (recalled.length !== result.steps.length || result.awarded < result.max)
    return 'Hard';
  const hinted = recalled.some(
    ({ stepId }) => (byStep.get(stepId)?.usedHints ?? 0) > 0,
  );
  return !hinted && elapsedMs <= quickMsPerMark * result.max ? 'Easy' : 'Good';
}

/** Match authored recall variants with the same case and whitespace rules as a blank answer. */
export function matchConcept(value: string, accept: readonly string[]) {
  const rules = ['case', 'whitespace'] as const;
  const input = normaliseBlank(value, rules);
  return (
    input !== '' &&
    accept.some((answer) => normaliseBlank(answer, rules) === input)
  );
}
