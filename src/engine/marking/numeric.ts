import { magnitude, matchesRounded, matchesValue } from './numeric-policy.ts';
import { wrong } from './objective.ts';
import {
  isEngineeringNotation,
  isScientificNotation,
  parseQuantity,
} from '../../units/index.ts';
import { readNumber, readValue } from '../../units/notation.ts';
import { compileExpression } from '../expr.ts';
import { numericQuantity } from '../templates/instantiate.ts';

import type { QuantitativeAnswer } from './numeric-policy.ts';
import type { ItemStep, StepGrade } from './types.ts';
import type { Quantity } from '../../units/index.ts';
import type { ExpressionValue } from '../expr.ts';
import type { ItemInstance } from '../templates/instantiate.ts';

type Scope = Readonly<Record<string, ExpressionValue>>;
type ParsedNumber = NonNullable<ReturnType<typeof readNumber>>;
type QuantitativeGrade = {
  grade: StepGrade;
  submitted?: Quantity;
  missingUnitPenalty?: number;
  significantFigures?: number;
};

const numberFeedback = 'Enter a finite number with its unit where required.';

function significantFigures({ mantissa, exponent }: ParsedNumber): number {
  const unsigned = mantissa.replace(/^[+-]/u, '');
  const digits = unsigned.replace('.', '').replace(/^0+/u, '');
  if (digits.length === 0) return 1 + (unsigned.split('.')[1]?.length ?? 0);
  return exponent !== undefined || unsigned.includes('.')
    ? digits.length
    : digits.replace(/0+$/u, '').length;
}

function evaluate(
  expression: string,
  step: ItemStep,
  item: ItemInstance,
  answer: QuantitativeAnswer,
  expected: Quantity,
  scope: Scope,
  submitted?: ReadonlyMap<string, Quantity>,
) {
  const code = compileExpression(expression, item.templateId);
  const bindings = { ...scope };
  let replaced = false;
  for (const id of step.followThrough) {
    const name = `$${id}`;
    if (!submitted || !code.symbols.includes(name)) continue;
    const value = submitted.get(id);
    if (value === undefined) return undefined;
    bindings[name] = value;
    replaced = true;
  }
  if (submitted && !replaced) return undefined;
  try {
    const result = numericQuantity(
      code.evaluate(bindings),
      expected,
      answer.unit,
    );
    // Some student values lead to undefined or unrepresentable results.
    magnitude(result, answer.unit);
    return result;
  } catch {
    return undefined;
  }
}

function sameDisplayUnit(submitted: Quantity, unit: string) {
  const symbol = typeof submitted === 'number' ? '1' : submitted.formatUnits();
  return [0, 1].every(
    (value) =>
      magnitude(parseQuantity(`${String(value)} ${symbol}`), unit) === value,
  );
}

function notationFeedback(
  answer: Extract<QuantitativeAnswer, { type: 'notation' }>,
  body: string,
  parts: ParsedNumber,
  submitted: Quantity,
  missingUnit: boolean,
): string | undefined {
  if (
    (answer.form === 'prefix' && missingUnit) ||
    !sameDisplayUnit(submitted, answer.unit)
  )
    return `Use the requested unit (${answer.unit}).`;
  switch (answer.form) {
    case 'scientific':
      return isScientificNotation(body)
        ? undefined
        : 'Use scientific notation with a mantissa from 1 up to 10 in magnitude, or use zero with exponent zero.';
    case 'engineering':
      return isEngineeringNotation(body)
        ? undefined
        : 'Use engineering notation with an exponent divisible by three and a mantissa from 1 up to 1000 in magnitude, or use zero with exponent zero.';
    case 'prefix':
      return parts.exponent === undefined
        ? undefined
        : 'Use the requested SI prefix with a plain decimal number.';
  }
  const exhaustive: never = answer.form;
  return exhaustive;
}

export function markNumeric(
  item: ItemInstance,
  step: ItemStep,
  answer: QuantitativeAnswer,
  raw: unknown,
  scope: Scope,
  prior: ReadonlyMap<string, Quantity>,
  examRole?: 'method' | 'result',
): QuantitativeGrade {
  if (typeof raw !== 'string') return { grade: wrong(numberFeedback) };
  const body = raw.trim().replace(/^delta\s+/iu, '');
  const parts = readNumber(body);
  if (!parts) return { grade: wrong(numberFeedback) };

  const { unit, sigFigs } = answer;
  const missingUnit = parts.unit === '' && unit !== '1';
  const { expected } = step;
  if (expected === null || Array.isArray(expected))
    throw new Error(
      `Missing expected quantity for ${item.templateId} step ${step.id}.`,
    );
  const expectedMagnitude = magnitude(expected, unit);
  let submitted: Quantity | undefined;
  let displayed: number;
  let written: number;
  try {
    written = readValue(parts.mantissa, parts.exponent);
  } catch {
    return { grade: wrong(numberFeedback) };
  }
  try {
    // Attach the display unit to a bare number, keeping the accepted precision.
    submitted = parseQuantity(missingUnit ? `${raw.trim()} ${unit}` : raw);
    displayed = magnitude(submitted, unit);
  } catch {
    if (!examRole || answer.type === 'notation')
      return {
        grade: {
          awarded: 0,
          outcome: 'unit-error',
          feedback: [
            `Check the unit for this quantity. The requested unit is ${unit}.`,
          ],
        },
      };
    // Compare the written magnitude in the requested scale. Follow-through still needs a quantity.
    submitted = undefined;
    displayed = written;
  }

  function matches(candidate: Quantity, displayedExpected: number): boolean {
    if (
      matchesValue(
        displayed,
        displayedExpected,
        answer,
        examRole ? 'exam' : item.difficulty,
      )
    )
      return true;
    if (sigFigs === undefined) return false;
    const submittedUnit =
      submitted === undefined
        ? unit
        : typeof submitted === 'number'
          ? '1'
          : submitted.formatUnits();
    try {
      return matchesRounded(
        written,
        magnitude(candidate, submittedUnit),
        sigFigs,
      );
    } catch {
      // The expected value can overflow in a tiny submitted unit.
      return false;
    }
  }

  let outcome: 'correct' | 'follow-through' = 'correct';
  if (!matches(expected, expectedMagnitude)) {
    const consequential = evaluate(
      answer.expr,
      step,
      item,
      answer,
      expected,
      scope,
      prior,
    );
    if (
      consequential !== undefined &&
      matches(consequential, magnitude(consequential, unit))
    ) {
      outcome = 'follow-through';
    } else {
      for (const model of step.misconceptions) {
        if (!Object.hasOwn(item.misconceptionCatalogue, model.id)) continue;
        const contextual = evaluate(
          model.expr,
          step,
          item,
          answer,
          expected,
          scope,
          prior,
        );
        const canonical = evaluate(
          model.expr,
          step,
          item,
          answer,
          expected,
          scope,
        );
        if (
          [contextual, canonical].some(
            (value) =>
              value !== undefined && matches(value, magnitude(value, unit)),
          )
        ) {
          return {
            ...(submitted !== undefined && { submitted }),
            grade: {
              awarded: 0,
              outcome: 'misconception',
              misconceptionId: model.id,
              feedback: [model.feedback],
              ...(model.misread && {
                deductions: [{ cause: 'misread', marks: step.marks }],
              }),
            },
          };
        }
      }
      return {
        ...(submitted !== undefined && { submitted }),
        grade: wrong('Check the value, sign and unit conversion.'),
      };
    }
  }

  if (answer.type === 'notation' && submitted !== undefined) {
    const feedback = notationFeedback(
      answer,
      body,
      parts,
      submitted,
      missingUnit,
    );
    if (feedback) return { submitted, grade: wrong(feedback) };
  }

  return {
    ...(submitted !== undefined && { submitted }),
    grade: {
      awarded: step.marks,
      outcome,
      feedback: [
        outcome === 'correct'
          ? 'Correct value.'
          : 'Follow-through credit for using your earlier answer consistently.',
      ],
    },
    ...((missingUnit || submitted === undefined) && examRole !== 'method'
      ? {
          missingUnitPenalty:
            examRole === 'result' && answer.type === 'numeric'
              ? 1
              : answer.type === 'numeric'
                ? answer.unitPenalty
                : 0.5,
        }
      : {}),
    ...(sigFigs !== undefined &&
    examRole !== 'method' &&
    significantFigures(parts) < sigFigs
      ? { significantFigures: sigFigs }
      : {}),
  };
}
