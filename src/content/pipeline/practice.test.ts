import { expect, test } from 'vitest';

import { preparePractice } from './practice';
import { markItem } from '../../engine/marking';
import { instantiate } from '../../engine/templates/instantiate';
import { loadExamplePaper, loadPaper } from '../load';

const paper = await loadExamplePaper('DE0000');
const template = paper?.templates.find(
  ({ id }) => id === 'DE0000.m01.t.trolley-run',
);
if (!template) throw new Error('The trolley practice template is unavailable.');

test.each([
  { seed: 2026, speed: 10, mean: 7, distance: 42 },
  { seed: 2027, speed: 12, mean: 8, distance: 32 },
  { seed: 991, speed: 7, mean: 4.5, distance: 22.5 },
  { seed: 655, speed: 14, mean: 8, distance: 48 },
  { seed: 5583, speed: 16, mean: 10, distance: 60 },
])(
  'matches independent trolley calculations at seed $seed',
  ({ seed, speed, mean, distance }) => {
    const item = instantiate(template, seed, 'mathml');
    const display = preparePractice(template, seed);
    const answers = [
      `${speed.toPrecision(3)} m/s`,
      `${mean.toPrecision(3)} m/s`,
      `${distance.toPrecision(3)} m`,
    ];
    expect(display.steps.map(({ modelAnswer }) => modelAnswer)).toEqual(
      answers,
    );
    const responses = display.steps.map(({ modelAnswer }, index) => ({
      stepId: item.steps[index]?.id ?? '',
      raw: modelAnswer,
      ms: 0,
      usedHints: 0,
      revealed: false,
    }));
    expect(markItem(item, responses).awarded).toBe(3);
  },
);

test('credits both consequential steps and rejects leaving out the initial speed', () => {
  const item = instantiate(template, 2026, 'mathml');
  const wrong = {
    stepId: 'final',
    raw: '6 m/s',
    ms: 0,
    usedHints: 0,
    revealed: false,
  };
  expect(markItem(item, [wrong])).toMatchObject({
    awarded: 0,
    steps: [
      expect.objectContaining({ outcome: 'misconception' }),
      expect.any(Object),
      expect.any(Object),
    ],
  });
  expect(
    markItem(item, [
      wrong,
      { ...wrong, stepId: 'mean', raw: '5 m/s' },
      { ...wrong, stepId: 'travel', raw: '30 m' },
    ]),
  ).toMatchObject({
    awarded: 2,
    steps: [
      { outcome: 'misconception' },
      { outcome: 'follow-through' },
      { outcome: 'follow-through' },
    ],
  });
});

test.each([
  ['DE4101.m01.t.si-unit-fluids', ' ↔ '],
  ['DE4101.m01.t.definition-specific-heat', 'one kelvin'],
  ['DE4101.m06.t.tensile-curve-label', 'steep segment'],
])('presents a readable model answer for %s', async (id, text) => {
  const mechanics = await loadPaper('DE4101');
  const authored = mechanics?.templates.find((entry) => entry.id === id);
  if (!authored) throw new Error('Missing Engineering Science template.');
  const view = preparePractice(authored, 2026);
  expect(
    view.steps.some(({ modelAnswer }) =>
      modelAnswer.toLowerCase().includes(text),
    ),
  ).toBe(true);
});
