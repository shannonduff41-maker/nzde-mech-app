import {
  calculatorDisplay,
  calculatorEntry,
  calculatorRegisters,
  hasImplicitDivisor,
} from '../../engine/calculator.ts';
import { at } from '../../engine/templates/instantiate.ts';
import { compileTemplateLiteral } from '../../engine/templates/text.ts';
import { prepareQuantityMagnitude } from '../../units/index.ts';
import { readNumber, readValue } from '../../units/notation.ts';

import type { Field } from './source.ts';
import type { ItemInstance } from '../../engine/templates/instantiate.ts';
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
export function prepareCalculatorEntries(
  template: QuestionTemplate,
  warn?: (field: Field) => void,
) {
  if (!template.steps.some(({ calc }) => calc)) return undefined;
  const entries = template.steps.map(({ calc }, index) =>
    calc?.map(({ keys, result, mode }, line) => {
      const keysField = ['steps', index, 'calc', line, 'keys'];
      const resultField = ['steps', index, 'calc', line, 'result'];
      return {
        mode,
        keysField,
        warned: false,
        resultField,
        keys: at(keysField, () => compileTemplateLiteral(keys, 'calculator')),
        result: at(resultField, () =>
          compileTemplateLiteral(result, 'calculator'),
        ),
      };
    }),
  );
  const readers = new Map<
    string,
    ReturnType<typeof prepareQuantityMagnitude>
  >();
  const verifiedDraws = new Set<string>();
  return (
    item: Pick<ItemInstance, 'constants' | 'params' | 'derived' | 'steps'>,
    verify = false,
  ) => {
    const values = { ...item.constants, ...item.params, ...item.derived };
    const rendered = entries.map((step) =>
      step?.map((entry) => ({
        mode: entry.mode,
        keys: at(entry.keysField, () => entry.keys(values)),
        result: at(entry.resultField, () => entry.result(values)),
      })),
    );
    if (!verify) return rendered;

    const expected = entries.map((step, index) => {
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
      const { unit } = answer.answerSpec;
      let read = readers.get(unit);
      if (!read) {
        read = prepareQuantityMagnitude(unit);
        readers.set(unit, read);
      }
      return read(answer.expected);
    });

    // Replay starts with empty registers, so identical programs and model
    // answers have the same outcome across seeds. Cache only successful checks.
    const signature = JSON.stringify([rendered, expected]);
    if (verifiedDraws.has(signature)) return rendered;

    let registers = calculatorRegisters;
    rendered.forEach((step, index) => {
      const modelValue = expected[index];
      if (modelValue === undefined) return;
      step?.forEach(({ mode, keys, result }, line) => {
        const entry = entries[index]?.[line];
        if (!entry) throw new Error('Missing calculator entry.');
        registers = at(entry.keysField, () =>
          calculatorEntry(keys, mode.angle, registers),
        );
        if (warn && !entry.warned && hasImplicitDivisor(keys)) {
          warn(entry.keysField);
          entry.warned = true;
        }
        at(entry.resultField, () => {
          const display = notation[mode.display ?? 'norm'];
          const replayed = calculatorDisplay(registers.ans, display);
          const model = calculatorDisplay(modelValue, display);
          const shown = displayValue(result);
          if (shown !== displayValue(replayed) || shown !== displayValue(model))
            throw new Error(
              `Calculator result "${result}" must match replay "${replayed}" and the model answer "${model}".`,
            );
        });
      });
    });
    if (verifiedDraws.size < 512) verifiedDraws.add(signature);
    return rendered;
  };
}
