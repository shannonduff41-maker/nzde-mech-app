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
  ['report-section-order', ' → '],
  ['jargon-swap', ' ↔ '],
  ['proof-hunt', ', '],
])('formats the authored feedback for %s', async (name, separator) => {
  const technicalLiteracy = await loadPaper('DE4103');
  const authored = technicalLiteracy?.templates.find(({ id }) =>
    id.endsWith(`.${name}`),
  );
  const answer = authored?.steps[0]?.answer;
  if (!authored || !answer) throw new Error('Missing feedback fixture.');
  const display = preparePractice(authored, 2026);
  const model = display.steps[0]?.modelAnswer;
  switch (answer.type) {
    case 'order':
      expect(model).toBe(answer.items.join(separator));
      break;
    case 'match':
      expect(model?.split(', ')).toContain(answer.pairs[0]?.join(separator));
      break;
    case 'hotspot':
      expect(model?.split(separator)).toEqual(
        answer.targets.map(({ label }) => label),
      );
      break;
    default:
      throw new Error('Unexpected feedback fixture.');
  }
});
