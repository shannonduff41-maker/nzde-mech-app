import { expect, it } from 'vitest';

import { prepareCalculatorEntries } from './calculator-entries.ts';
import { parseQuantity } from '../../units/index.ts';
import { QuestionTemplate } from '../schema/index.ts';

import type { ItemInstance } from '../../engine/templates/instantiate.ts';

it('checks the model value again when identical calculator entries accompany a different answer', () => {
  const template = QuestionTemplate.parse({
    id: 'DE0000.m01.t.scaled-length',
    title: 'Scale a length',
    outcomes: ['DE0000.LO1'],
    skills: ['DE0000.LO1.s01'],
    difficulty: 'intro',
    params: {},
    stem: 'Double the given length.',
    steps: [
      {
        id: 'length',
        prompt: 'Calculate the new length.',
        marks: 1,
        workedSolution: 'Multiply the given length by two.',
        answer: { type: 'numeric', unit: 'm', expr: '4 m', check: '2 m + 2 m' },
        calc: [{ mode: { angle: 'deg' }, keys: '24÷2(1+2)', result: '4' }],
      },
    ],
    cite: [{ book: 'bird-sme', chapter: '1' }],
    goldenCases: 'scaled-length.golden.json',
  });
  const warnings: unknown[] = [];
  const replay = prepareCalculatorEntries(template, (field) =>
    warnings.push(field),
  );
  const step = template.steps[0];
  if (!replay || !step) throw new Error('Expected a worked calculator step.');
  const { id, prompt, marks, answer } = step;
  function item(
    length: string,
  ): Pick<ItemInstance, 'constants' | 'params' | 'derived' | 'steps'> {
    return {
      constants: {},
      params: {},
      derived: {},
      steps: [
        {
          id,
          promptHtml: prompt,
          marks,
          answerSpec: answer,
          expected: parseQuantity(length),
          followThrough: [],
          misconceptions: [],
        },
      ],
    };
  }
  expect(() => replay(item('4 m'), true)).not.toThrow();
  expect(() => replay(item('4 m'), true)).not.toThrow();
  expect(warnings).toEqual([['steps', 0, 'calc', 0, 'keys']]);
  expect(() => replay(item('5 m'), true)).toThrow(
    'Calculator result "4" must match replay "4" and the model answer "5".',
  );
});
