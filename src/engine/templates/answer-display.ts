import { formatQuantity } from '../../units/index.ts';
import { readNumber } from '../../units/notation.ts';

import type { AnswerSpec } from '../../content/schema/question.ts';
import type { Quantity } from '../../units/index.ts';

/** Format the model answer in the authored unit and notation. */
export function displayAnswer(
  expected: Quantity,
  spec: Extract<AnswerSpec, { type: 'numeric' | 'notation' }>,
) {
  const precision = { unit: spec.unit, sigFigs: spec.sigFigs ?? 3 };
  if (spec.type === 'notation' && spec.form !== 'prefix')
    return formatQuantity(expected, { ...precision, notation: spec.form });
  const fixed = formatQuantity(expected, precision);
  if (
    spec.type === 'numeric' &&
    spec.sigFigs !== undefined &&
    /^[-+]?\d*?[1-9]\d*0$/u.test(readNumber(fixed)?.mantissa ?? '')
  )
    return formatQuantity(expected, { ...precision, notation: 'engineering' });
  return fixed;
}
