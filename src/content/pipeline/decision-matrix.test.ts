import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import misconceptions from '../../../content/_shared/misconceptions.json';
import { generator } from '../../../content/DE4103/generators/decision-matrix';
import content from '../../../content/DE4103/modules/m01-information/templates/decision-matrix.json';
import { markItem } from '../../engine/marking';
import { instantiate } from '../../engine/templates/instantiate';
import { QuestionTemplate } from '../schema/question';

import type { Response } from '../../engine/marking';

const template = {
  ...QuestionTemplate.parse(content),
  context: {
    contentVersion: 'matrix-test',
    constants: { values: {}, tables: {} },
    misconceptions,
    generator,
  },
};

function answers(values: Record<string, number | string>): Response[] {
  return Object.entries(values).map(([stepId, value]) => ({
    stepId,
    raw: String(value),
    usedHints: 0,
    revealed: false,
    ms: 0,
  }));
}

describe('decision matrix in the study player', () => {
  it('binds the registered generator data and reproduces its full solution for every sampled seed', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const question = generator.sample(seed, template.difficulty);
      const item = instantiate(template, seed);
      expect(item.params).toEqual(question.bindings?.());
      const { primary } = question.answers();
      const expected = z.record(z.string(), z.number()).parse(primary);
      expect(Object.keys(expected)).toEqual(item.steps.map(({ id }) => id));
      for (const step of item.steps) {
        expect(step.expected).toBeCloseTo(expected[step.id] ?? NaN, 10);
      }
    }
  });

  it.each([
    ['2.692', '4.000', '3.308', 7],
    ['2.69', '4.00', '3.31', 7],
    ['2.69', '4', '3.31', 6.5],
  ])(
    'marks totals %s, %s and %s at the requested precision',
    (a, b, c, awarded) => {
      const item = Array.from({ length: 80 }, (_, i) =>
        instantiate(template, i),
      ).find(
        ({ params, steps }) =>
          params.wa === 2 &&
          params.ws === 8 &&
          params.wu === 3 &&
          steps.find(({ id }) => id === 'winner')?.expected === 2,
      );
      if (!item) throw new Error('Expected the setup-priority matrix.');
      const result = markItem(
        item,
        answers({
          access: 2 / 13,
          setup: 8 / 13,
          upkeep: 3 / 13,
          a,
          b,
          c,
          winner: '2',
        }),
      );
      expect(result.awarded).toBe(awarded);
    },
  );

  it('awards follow-through for a valid total based on an incorrect access share', () => {
    const question = generator.fromFixture({ priority: 'access', rotation: 0 });
    const result = question.mark({
      access: 0.5,
      setup: 0.25,
      upkeep: 1 / 6,
      a: 3.5,
    });
    expect(
      result.steps.find(({ stepId }) => stepId === 'access'),
    ).toMatchObject({ outcome: 'wrong' });
    expect(result.steps.find(({ stepId }) => stepId === 'a')).toMatchObject({
      outcome: 'follow-through',
      awarded: 1,
    });
    const seed = 17;
    const item = instantiate(template, seed);
    const { wa, ws, wu, aa, as, au } = item.params;
    const weightSum = Number(wa) + Number(ws) + Number(wu);
    const setup = Number(ws) / weightSum;
    const upkeep = Number(wu) / weightSum;
    const access = 0.1;
    const carried =
      access * Number(aa) + setup * Number(as) + upkeep * Number(au);
    const mark = markItem(
      item,
      answers({ access, setup, upkeep, a: Number(carried.toPrecision(3)) }),
    );
    expect(mark.steps.find(({ stepId }) => stepId === 'access')).toMatchObject({
      outcome: 'wrong',
      awarded: 0,
    });
    expect(mark.steps.find(({ stepId }) => stepId === 'a')).toMatchObject({
      outcome: 'follow-through',
      awarded: 1,
    });
  });

  it('awards zero for an unnormalised total and explains the misconception', () => {
    const item = instantiate(template, 5);
    const { wa, ws, wu, aa, as, au } = item.params;
    const raw =
      Number(wa) * Number(aa) +
      Number(ws) * Number(as) +
      Number(wu) * Number(au);
    const mark = markItem(item, answers({ a: raw }));
    expect(mark).toMatchObject({ awarded: 0, max: 7 });
    expect(mark.steps.find(({ stepId }) => stepId === 'a')).toMatchObject({
      outcome: 'misconception',
      misconceptionId: 'matrix-omits-normalisation',
    });
    expect(
      generator
        .fromFixture({ priority: 'access', rotation: 0 })
        .mark({ a: 47 }),
    ).toMatchObject({ awarded: 0 });
  });

  it('rejects a missing binding source before presenting a question', () => {
    expect(() =>
      instantiate(
        { ...template, context: { ...template.context, generator: undefined } },
        0,
      ),
    ).toThrow(/registered generator with template bindings/u);
  });
});
