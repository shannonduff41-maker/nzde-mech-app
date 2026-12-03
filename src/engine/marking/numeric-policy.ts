import { convertQuantity } from '../../units/index.ts';
import { formatNumber, readNumber, readValue } from '../../units/notation.ts';

import type { AnswerSpec, Difficulty } from '../../content/schema/index.ts';
import type { Quantity } from '../../units/index.ts';

export type QuantitativeAnswer = Extract<
  AnswerSpec,
  { type: 'numeric' | 'notation' }
>;

const roundOff = 4 * Number.EPSILON;
const roundOffFraction = 1e-12;

/** Read a quantity's unrounded magnitude in an explicitly specified display unit. */
export function magnitude(quantity: Quantity, unit: string): number {
  const converted = convertQuantity(quantity, unit);
  return typeof converted === 'number' ? converted : converted.toNumber();
}

function relativeError(actual: number, expected: number, difference: number) {
  // Subtraction can overflow for finite values of opposite sign.
  return Number.isFinite(difference)
    ? difference / Math.abs(expected)
    : Math.abs(actual / expected - 1);
}

function atAbsoluteBoundary(
  actual: number,
  expected: number,
  allowance: number,
) {
  const boundary =
    actual < expected ? expected - allowance : expected + allowance;
  if (!Number.isFinite(boundary)) return false;
  // Subtracting nearly equal quantities, including after an affine conversion,
  // can magnify rounding error. Keep the allowance narrow even at large scales.
  const slack = Math.min(
    Math.abs(boundary) * roundOff,
    allowance * roundOffFraction,
  );
  return Math.abs(actual - boundary) <= slack;
}

/** Compare signed values in the requested unit against the answer's tolerance. */
export function matchesValue(
  actual: number,
  expected: number,
  answer: QuantitativeAnswer,
  difficulty: Difficulty,
): boolean {
  if (actual === expected) return true;

  const difference = Math.abs(actual - expected);
  const relative =
    expected === 0 ? Infinity : relativeError(actual, expected, difference);
  if (answer.type === 'notation') {
    if (relative <= roundOff) return true;
  } else {
    const tolerance =
      answer.tolerance.rel ??
      (difficulty === 'exam' && (answer.sigFigs ?? 0) >= 3 ? 0.005 : 0.01);
    const absolute = answer.tolerance.abs ?? 0;
    if (
      (tolerance > 0 &&
        relative <=
          tolerance + Math.min(tolerance * roundOffFraction, roundOff)) ||
      (absolute > 0 &&
        (difference <= absolute ||
          atAbsoluteBoundary(actual, expected, absolute)))
    )
      return true;
  }
  return false;
}

/** Round a display magnitude at the requested precision, if it remains representable. */
export function roundedValue(
  expected: number,
  precision: number,
): number | undefined {
  try {
    const parts = readNumber(formatNumber(expected, precision, 'scientific'));
    return parts && readValue(parts.mantissa, parts.exponent);
  } catch {
    // No finite answer at this precision, such as a carry across Number.MAX_VALUE.
    return undefined;
  }
}

/** Check the decimal value rounded at the precision requested in the question. */
export function matchesRounded(
  actual: number,
  expected: number,
  precision: number,
): boolean {
  const rounded = roundedValue(expected, precision);
  return rounded !== undefined && roundedValue(actual, precision) === rounded;
}
