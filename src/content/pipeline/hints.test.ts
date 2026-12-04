import { expect, test } from 'vitest';

import { prepareHintChecks } from './hints.ts';
import { instantiate } from '../../engine/templates/instantiate.ts';
import { QuestionTemplate } from '../schema/question.ts';

import type { Step } from '../schema/index.ts';
import type { z } from 'zod';

type Hints = z.input<typeof Step>['hint'];

function template(hint: Hints, expr = 'area', unit = 'm²') {
  return QuestionTemplate.parse({
    id: 'DE0000.m01.t.rectangle',
    title: 'Rectangular plate',
    outcomes: ['DE0000.LO1'],
    skills: ['DE0000.LO1.s01'],
    difficulty: 'intro',
    params: { width: { kind: 'range', min: 2, max: 6, step: 1, unit: 'm' } },
    stem: 'A rectangular plate is {{width|m}} wide and 2 m high.',
    derived: { area: 'width * 2 m', alias: 'width * (2000 mm)' },
    steps: [
      {
        id: 'area',
        prompt: 'Find the area.',
        marks: 1,
        answer: { type: 'numeric', expr, check: 'width * 2 m', unit },
        hint,
        workedSolution: 'Multiply width by height.',
      },
    ],
    cite: [{ book: 'bird-sme', chapter: '1' }],
    goldenCases: 'area.golden.json',
  });
}

test.each([
  '{{area}}',
  '{{ area | m² | 2sf }}',
  '{{area|mm²}}',
  '$A={{area||3sf}}$.',
])('rejects own-answer interpolation at any rung in %s', (text) => {
  expect(() =>
    prepareHintChecks(
      template([text, '$A={{width|m}}\\times 2\\,\\text{m}$.']),
    ),
  ).toThrow('Hint interpolates its own answer');
});

test.each(['{{alias}}', '{{alias|mm²|3sf}}', '$A={{alias||3sf}}$.'])(
  'rejects the same derived quantity through an alias in %s',
  (text) => {
    const question = template(
      [text, '$A={{width|m}}\\times 2\\,\\text{m}$.'],
      'width * 2 m',
    );
    const checks = prepareHintChecks(question);
    for (const seed of [1, 2, 3]) checks?.sample(instantiate(question, seed));
    expect(() => checks?.verify()).toThrow(
      'Hint discloses its own answer through "{{alias}}"',
    );
  },
);

test.each([
  'Keys: 2 * {{width}}',
  'Start with {{width|m}} × 2 in the calculator.',
  '[2][×][3][=]',
])('rejects direct keystrokes in %s', (text) => {
  expect(() => prepareHintChecks(template([text]))).toThrow(
    'Move calculator keystrokes',
  );
});

test('keeps substituted operands and allows a tagged final reveal', () => {
  const question = template([
    '$A = {{width|m}}\\times 2\\,\\text{m}$.',
    { text: 'This gives {{alias|mm²}}.', reveals: true },
  ]);
  const checks = prepareHintChecks(question);
  checks?.sample(instantiate(question, 1));
  expect(() => checks?.verify()).not.toThrow();
  expect(() =>
    template([
      { text: 'This gives {{area|m²}}.', reveals: true },
      'Use the width.',
    ]),
  ).toThrow('Place a reveal at the end');
});

test('rejects a literal result in a different unit', () => {
  const question = template(['The area is 6000000 mm².'], '6 m^2');
  const checks = prepareHintChecks(question);
  checks?.sample(instantiate(question, 1));
  expect(() => checks?.verify()).toThrow('the literal result');
});

test('accepts the printed scale of a conversion and rejects converting the operand to the requested scale', () => {
  const honest = template(
    ['$s = {{width|m}}\\times (1000\\,\\text{mm}/1\\,\\text{m})$.'],
    'width to mm',
    'mm',
  );
  const leak = template(['$s = {{width|mm}}$.'], 'width to mm', 'mm');
  const first = prepareHintChecks(honest);
  const second = prepareHintChecks(leak);
  first?.sample(instantiate(honest, 1));
  second?.sample(instantiate(leak, 1));
  expect(() => first?.verify()).not.toThrow();
  expect(() => second?.verify()).toThrow('Hint discloses its own answer');
});

test('recognises a scaled number and a separately typeset unit as one result', () => {
  const question = template([
    'The area is ${{scaled||3sf}}\\,\\text{mm²}$.',
    '$A={{width|m}}\\times 2\\,\\text{m}$.',
  ]);
  question.derived.scaled = 'area/(1 mm^2)';
  const checks = prepareHintChecks(question);
  checks?.sample(instantiate(question, 1));
  expect(() => checks?.verify()).toThrow('through "{{scaled}}"');
});

test('recognises split scientific notation and checks that an ordinary ladder ends with a substitution', () => {
  const question = template([
    '$A={{coefficient||3sf}}\\times 10^{ {{exponent}} }$.',
  ]);
  question.derived.coefficient = 'area/(10 m^2)';
  question.derived.exponent = '1';
  const checks = prepareHintChecks(question);
  checks?.sample(instantiate(question, 1));
  expect(() => checks?.verify()).toThrow('the coefficient and exponent');
  expect(() =>
    prepareHintChecks(template(['Use the width.']))?.verify(),
  ).toThrow('End the numeric hint ladder with a substituted equation');
});

function worded(answer: Record<string, unknown>, hint: Hints) {
  return QuestionTemplate.parse({
    id: 'DE0000.m01.t.wording',
    title: 'Worded answer',
    outcomes: ['DE0000.LO1'],
    skills: ['DE0000.LO1.s01'],
    difficulty: 'intro',
    params: { width: { kind: 'range', min: 2, max: 6, step: 1, unit: 'm' } },
    stem: 'A rectangular plate is {{width|m}} wide.',
    derived: {},
    steps: [
      {
        id: 'word',
        prompt: 'Answer the question.',
        marks: 1,
        answer,
        hint,
        workedSolution: 'Recall the definition.',
      },
    ],
    cite: [{ book: 'bird-sme', chapter: '1' }],
    goldenCases: 'word.golden.json',
  });
}

const blank = { type: 'blank', accept: ['newton', 'N'] };
const choice = {
  type: 'choice',
  options: [
    { id: 'a', text: 'Series connection' },
    { id: 'b', text: 'Parallel connection' },
    { id: 'c', text: 'Yes' },
  ],
  correct: ['b'],
};

test.each([
  ['a blank answer in a sentence', blank, ['Name it using the newton.']],
  ['a blank answer in other case', blank, ['Say “NEWTON”.']],
  ['a plural of a blank answer', blank, ['Count the newtons.']],
  ['a blank answer inside a placeholder-free rung', blank, ['Use N.']],
  ['the correct choice text', choice, ['Pick the parallel connection.']],
  ['a pointer to the correct option', choice, ['Choose option b.']],
])('rejects %s in a non-reveal rung', (_name, answer, hint) => {
  expect(() => prepareHintChecks(worded(answer, hint))).toThrow(
    /discloses the accepted answer|points at the correct option/u,
  );
});

test.each([
  [
    'a nudge that avoids the blank answer',
    blank,
    ['Combine mass and acceleration.'],
  ],
  ['a word that only contains an answer', blank, ['Use a Newtonian view.']],
  [
    'a rung that compares both choices',
    choice,
    ['Compare series connection with parallel connection.'],
  ],
  [
    'text of a very short correct choice',
    { ...choice, correct: ['c'] },
    ['Yes or no depends on the current.'],
  ],
  ['a pointer to a wrong option', choice, ['Option a shares one current.']],
  [
    'a placeholder in place of an answer',
    blank,
    ['Resolve {{width|m}} first.'],
  ],
  [
    'a reveal rung that gives the answer',
    blank,
    [{ text: 'It is the newton.', reveals: true }],
  ],
])('allows %s', (_name, answer, hint) => {
  expect(() => prepareHintChecks(worded(answer, hint as Hints))).not.toThrow();
});
