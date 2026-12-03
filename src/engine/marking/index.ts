import { markNumeric } from './numeric.ts';
import { markObjective, scored, wrong } from './objective.ts';
import { masteryConfig } from '../mastery/config.ts';

import type {
  GridSketchMarker,
  ItemStep,
  MarkingOptions,
  MarkResult,
  MasteryCreditOptions,
  Response,
  StepGrade,
} from './types.ts';
import type { Quantity } from '../../units/index.ts';
import type { ExpressionValue } from '../expr.ts';
import type { ItemInstance } from '../templates/instantiate.ts';

export type {
  GridSketch,
  GridSketchMarker,
  MarkingOptions,
  MarkResult,
  MarkLoss,
  LossCause,
  MasteryCreditOptions,
  Response,
  StepMark,
} from './types.ts';

function responsesByStep(responses: readonly Response[]) {
  return new Map(responses.map((response) => [response.stepId, response]));
}

function markSketch(
  item: ItemInstance,
  step: ItemStep,
  generator: string,
  raw: Exclude<Response['raw'], null>,
  delegate: GridSketchMarker | undefined,
): StepGrade {
  if (typeof raw === 'string' || Array.isArray(raw))
    return wrong('Submit the drawing on the grid.');
  const result = delegate?.(generator, item, step, raw);
  if (
    !result ||
    !Number.isFinite(result.awarded) ||
    result.awarded < 0 ||
    result.awarded > step.marks
  )
    return wrong('Sketch marking is unavailable for this question.');
  const grade = scored(result.awarded, step.marks, [...result.feedback]);
  const { misconceptionId } = result;
  return grade.outcome === 'wrong' &&
    misconceptionId &&
    Object.hasOwn(item.misconceptionCatalogue, misconceptionId)
    ? { ...grade, outcome: 'misconception', misconceptionId }
    : grade;
}

/** Mark the latest response for each step, in the authored order. */
export function markItem(
  item: ItemInstance,
  responses: readonly Response[],
  options: MarkingOptions = {},
): MarkResult {
  const byStep = responsesByStep(responses);
  const correctScope: Record<string, ExpressionValue> = {
    ...item.constants,
    ...item.params,
    ...item.derived,
  };
  const prior = new Map<string, Quantity>();
  let unitDeducted = false;
  let precisionDeducted = false;
  let durationMs = 0;
  const lastNumeric = item.steps.reduce(
    (last, { answerSpec }, index) =>
      answerSpec.type === 'numeric' ? index : last,
    -1,
  );
  const steps = item.steps.map((step, index) => {
    const { answerSpec } = step;
    const role = options.exam
      ? (step.examRole ??
        (index === lastNumeric ||
        (answerSpec.type === 'numeric' &&
          (answerSpec.sigFigs !== undefined || item.table !== undefined)) ||
        answerSpec.type === 'notation'
          ? 'result'
          : 'method'))
      : undefined;
    const answer =
      answerSpec.type === 'numeric' && role === 'result'
        ? { ...answerSpec, sigFigs: answerSpec.sigFigs ?? 3 }
        : answerSpec;
    const response = byStep.get(step.id);
    const raw = response?.raw ?? null;
    durationMs += response?.ms ?? 0;
    let grade: StepGrade;
    if (
      raw === null ||
      (typeof raw === 'string' && raw.trim() === '') ||
      (Array.isArray(raw) && raw.length === 0 && answer.type !== 'self-marked')
    ) {
      grade = {
        awarded: 0,
        outcome: 'blank',
        feedback: ['No answer submitted.'],
      };
    } else if (answer.type === 'numeric' || answer.type === 'notation') {
      const numeric = markNumeric(
        item,
        step,
        answer,
        raw,
        correctScope,
        prior,
        role,
      );
      grade = numeric.grade;
      if (numeric.submitted !== undefined)
        prior.set(step.id, numeric.submitted);
      if (numeric.significantFigures !== undefined) {
        grade.outcome = 'sigfig-error';
        grade.feedback.push(
          `Give the answer to ${String(numeric.significantFigures)} significant figures.`,
        );
        if (!precisionDeducted && grade.awarded > 0) {
          const marks = Math.min(grade.awarded, 0.5);
          grade.awarded -= marks;
          grade.deductions = [{ cause: 'rounding', marks }];
          precisionDeducted = true;
        }
      }
      if (numeric.missingUnitPenalty !== undefined) {
        grade.outcome = 'unit-error';
        grade.feedback.push('Include the unit with your answer.');
        if (
          !unitDeducted &&
          grade.awarded > 0 &&
          numeric.missingUnitPenalty > 0
        ) {
          const rounding = grade.deductions?.[0]?.marks ?? 0;
          const marks = Math.min(
            grade.awarded,
            numeric.missingUnitPenalty,
            options.exam ? 1 - rounding : grade.awarded,
          );
          grade.awarded -= marks;
          grade.deductions = [
            ...(grade.deductions ?? []),
            { cause: 'unit', marks },
          ];
          unitDeducted = true;
        }
      }
    } else if (answer.type === 'grid-sketch') {
      grade = markSketch(
        item,
        step,
        answer.generator,
        raw,
        options.markGridSketch,
      );
    } else {
      grade = markObjective(
        answer,
        raw,
        step.marks,
        item.misconceptionCatalogue,
      );
    }

    if (
      (answer.type === 'numeric' || answer.type === 'notation') &&
      step.expected !== null &&
      !Array.isArray(step.expected)
    )
      correctScope[`$${step.id}`] = step.expected;
    return { stepId: step.id, max: step.marks, ...grade };
  });

  return {
    awarded: steps.reduce((sum, step) => sum + step.awarded, 0),
    max: steps.reduce((sum, step) => sum + step.max, 0),
    steps,
    durationMs,
  };
}

/** Derive evidence for one skill from the marked steps and their recorded assistance. */
export function calculateMasteryCredit(
  result: MarkResult,
  responses: readonly Response[],
  { objectivePass = false, policy = masteryConfig }: MasteryCreditOptions = {},
): number {
  if (result.max === 0) return 0;
  const byStep = responsesByStep(responses);
  const evidence = result.steps.reduce((credit, step) => {
    const response = byStep.get(step.stepId);
    if (!response || response.revealed) return credit;
    const cap =
      step.outcome === 'self-marked' && !objectivePass
        ? policy.selfMarkedCreditCap
        : 1;
    const earned = Math.min(step.awarded, step.max * cap);
    return credit + earned * policy.hintCreditMultiplier ** response.usedHints;
  }, 0);
  return evidence / result.max;
}
