import { expect, test } from 'vitest';

import { prepareReviewDraw } from './review-seed';
import constants from '../../../content/_sample/_shared/constants.json';
import template from '../../../content/_sample/DE0000/modules/m01-motion/templates/speed-and-distance.json';
import { Constants, QuestionTemplate } from '../../content/schema';
import { instantiate } from '../templates/instantiate';

test('each template review changes the visible parameters and replays from its seed', () => {
  const question = {
    ...QuestionTemplate.parse(template),
    context: {
      contentVersion: 'sample',
      constants: Constants.parse(constants),
      misconceptions: {},
    },
  };
  const draw = (seed: number) => instantiate(question, seed, 'mathml');
  let seed: number | undefined;
  let stem: string | undefined;
  const seeds = new Set<number>();
  for (let revision = 0; revision < 60; revision++) {
    const next = prepareReviewDraw(
      question.id,
      seed,
      draw,
      (item) => item.stemHtml,
    );
    expect(next.value.stemHtml).not.toBe(stem);
    expect(draw(next.seed).params).toEqual(next.value.params);
    seed = next.seed;
    stem = next.value.stemHtml;
    seeds.add(seed);
  }
  expect(seeds.size).toBe(60);
});

test('a fixed prompt still gets a fresh seed and the unsigned sequence wraps', () => {
  const next = prepareReviewDraw(
    'fixed',
    0xffffffff,
    () => 'same',
    (value) => value,
  );
  expect(next).toEqual({ seed: 0, value: 'same' });
});

test('skips consecutive seeds that display the same parameters', () => {
  const next = prepareReviewDraw(
    'small pool',
    0,
    (seed) => (seed < 3 ? 'first' : 'second'),
    (value) => value,
  );
  expect(next).toEqual({ seed: 3, value: 'second' });
});

test('steps through seeds even when the template declares no sampled parameters', () => {
  expect(prepareReviewDraw('fixed', 10, () => 'same')).toEqual({
    seed: 11,
    value: 'same',
  });
});
