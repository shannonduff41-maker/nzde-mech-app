import {
  calculatorDisplay,
  calculatorEntry,
  calculatorRegisters,
} from '../../engine/calculator.ts';
import { magnitude } from '../../engine/marking/numeric-policy.ts';
import { at } from '../../engine/templates/instantiate.ts';
import { compileTemplateLiteral } from '../../engine/templates/text.ts';
import { readNumber, readValue } from '../../units/notation.ts';

import type { ItemInstance } from '../../engine/templates/instantiate.ts';
import type { CalculatorEntry } from '../schema/calculator.ts';
import type { QuestionTemplate } from '../schema/question.ts';

const notation = {
  norm: 'norm-1',
  sci: 'scientific',
  eng: 'engineering',
} as const;

function displayValue(text: string) {
  const parsed = readNumber(text);
  if (!parsed || parsed.unit)
    throw new Error(
      'Enter a calculator result as a number in the step’s answer unit.',
    );
  return readValue(parsed.mantissa, parsed.exponent);
}

/** Bind authored keystrokes to the same seeded numbers shown in the solution. */
export function prepareCalculatorEntries(template: QuestionTemplate) {
  if (!template.steps.some(({ calc }) => calc)) return undefined;
  const entries = template.steps.map(({ calc }, index) =>
    calc?.map(({ keys, result, mode }, line) => {
      const field = ['steps', index, 'calc', line];
      return {
        mode,
        field,
        keys: at([...field, 'keys'], () =>
          compileTemplateLiteral(keys, 'calculator'),
        ),
        result: at([...field, 'result'], () =>
          compileTemplateLiteral(result, 'calculator'),
        ),
      };
    }),
  );
  return (
    item: Pick<ItemInstance, 'constants' | 'params' | 'derived' | 'steps'>,
    verify = false,
  ) => {
    const values = { ...item.constants, ...item.params, ...item.derived };
    let registers = calculatorRegisters;
    return entries.map((step, index): CalculatorEntry[] | undefined => {
      if (!step) return undefined;
      const answer = item.steps[index];
      if (
        !answer ||
        (answer.answerSpec.type !== 'numeric' &&
          answer.answerSpec.type !== 'notation') ||
        answer.expected === null ||
        Array.isArray(answer.expected)
      )
        throw new Error('Calculator entries require a numeric model answer.');
      const expected = magnitude(answer.expected, answer.answerSpec.unit);
      return step.map((entry) => {
        const keys = at([...entry.field, 'keys'], () => entry.keys(values));
        const result = at([...entry.field, 'result'], () =>
          entry.result(values),
        );
        if (verify) {
          registers = at([...entry.field, 'keys'], () =>
            calculatorEntry(keys, entry.mode.angle, registers),
          );
          at([...entry.field, 'result'], () => {
            const display = notation[entry.mode.display ?? 'norm'];
            const replayed = calculatorDisplay(registers.ans, display);
            const model = calculatorDisplay(expected, display);
            const shown = displayValue(result);
            if (
              shown !== displayValue(replayed) ||
              shown !== displayValue(model)
            )
              throw new Error(
                `Calculator result "${result}" must match replay "${replayed}" and the model answer "${model}".`,
              );
          });
        }
        return { mode: entry.mode, keys, result };
      });
    });
  };
}
