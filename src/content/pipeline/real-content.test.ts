// @vitest-environment node

import { resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { validateContent } from './index';
import { createGeneratorRegistry } from '../../engine/generators';
import { describeGenerator } from '../../engine/generators/harness.test-utils';
import { markItem } from '../../engine/marking';
import { displayAnswer } from '../../engine/templates/answer-display';
import { instantiate } from '../../engine/templates/instantiate';

import type { Response } from '../../engine/marking';
import type { ItemInstance } from '../../engine/templates/instantiate';

const content = await validateContent(
  resolve(import.meta.dirname, '../../../content'),
);
if (content.errors.length) throw new Error(content.errors.join('\n'));

it('discovers and verifies the standalone centroid generator in the real content tree', () => {
  expect(content.errors).toEqual([]);
  expect(content.files).toContain('_sample/generators/rect-centroid.ts');
  expect(
    [...content.generators.values()].some((registry) =>
      registry.has('rect-centroid'),
    ),
  ).toBe(false);
}, 30_000);

for (const { source, data, golden } of content.generatorFixtures) {
  describe(source.path, () => {
    const gen = { ...data, golden };
    describeGenerator(gen, { seeds: 1000 });
  });
}

function perfect({
  answerSpec: answer,
  expected,
}: ItemInstance['steps'][number]): Response['raw'] {
  switch (answer.type) {
    case 'numeric':
    case 'notation':
      if (expected === null || Array.isArray(expected))
        throw new Error('Missing numerical model.');
      return displayAnswer(expected, answer);
    case 'choice':
      return answer.multiple ? answer.correct : (answer.correct[0] ?? null);
    case 'blank':
      return answer.accept[0] ?? null;
    case 'order':
      return answer.items;
    case 'match':
      return Object.fromEntries(answer.pairs);
    case 'hotspot':
      return answer.targets.map(({ id }) => id);
    case 'self-marked': {
      const ticks = answer.keyPoints.map((_, i) => String(i));
      return answer.writing
        ? { draft: answer.modelAnswer, comparing: true, ticks }
        : ticks;
    }
    case 'grid-sketch':
      throw new Error('A drawing response needs the registered generator.');
  }
}

describe('Technical Literacy content', () => {
  beforeAll(() => {
    expect(content.errors).toEqual([]);
  }, 30_000);

  it('teaches and objectively checks every skill across the five outcomes', () => {
    const coverage = content.coverage.find(({ code }) => code === 'DE4103');
    for (const [outcome, count, minutes, items] of [
      [1, 9, 15, 10],
      [2, 6, 12, 7],
      [3, 10, 20, 12],
      [4, 11, 25, 8],
      [5, 7, 12, 8],
    ]) {
      const row = coverage?.outcomes.find(
        ({ id }) => id === `DE4103.LO${String(outcome)}`,
      );
      expect(row?.gaps).toEqual([]);
      expect(row?.skills).toHaveLength(count ?? 0);
      for (const skill of row?.skills ?? []) {
        expect(skill.lessons.length).toBeGreaterThanOrEqual(1);
        expect(skill.templates.length).toBeGreaterThanOrEqual(3);
        expect(skill.checkpoints).toHaveLength(1);
      }
      const checkpoint = content.catalogue.modules.get(
        row?.checkpoints[0] ?? '',
      )?.data.checkpoint;
      expect(checkpoint?.minutes).toBe(minutes);
      expect(checkpoint?.items).toHaveLength(items ?? 0);
      if (outcome === 4)
        expect(
          checkpoint?.items.filter(({ template }) =>
            template.endsWith('.t.iso-to-ortho'),
          ),
        ).toHaveLength(2);
      expect(
        checkpoint?.items.every(({ difficulty }) => difficulty === 'exam'),
      ).toBe(true);
    }
  });

  it('uses substantive variants and limits repeated hints throughout the DE4103 question bank', () => {
    const hints = new Map<string, Set<string>>();
    for (const { data } of content.catalogue.templates.values()) {
      if (!data.id.startsWith('DE4103.')) continue;
      const conceptual = data.steps.every(
        ({ answer }) =>
          answer.type !== 'numeric' &&
          answer.type !== 'notation' &&
          answer.type !== 'grid-sketch',
      );
      if (conceptual) {
        expect(data.params, data.id).not.toHaveProperty('team');
        expect(data.params, data.id).not.toHaveProperty('site');
        const scenario = data.params.scenario;
        if (scenario?.kind === 'choice') {
          expect(new Set(scenario.values).size, data.id).toBeGreaterThanOrEqual(
            2,
          );
          expect(scenario.values.length, data.id).toBeLessThanOrEqual(3);
        }
      }
      for (const { hint } of data.steps) {
        for (const text of hint) {
          const owners = hints.get(text) ?? new Set<string>();
          owners.add(data.id);
          hints.set(text, owners);
        }
      }
    }
    for (const [hint, templates] of hints)
      expect(templates.size, hint).toBeLessThanOrEqual(3);
  });

  it('marks all authored model responses and leaves empty responses at zero', () => {
    const templates = [...content.catalogue.templates.values()].filter(
      ({ data }) => data.id.startsWith('DE4103.'),
    );
    expect(templates.length).toBeGreaterThan(57);
    const authoredGenerators = content.generators.get('DE4103');
    const registry = createGeneratorRegistry(
      [...(authoredGenerators?.values() ?? [])].map(({ data }) => data),
    );
    for (const { data } of templates) {
      const item = instantiate(
        {
          ...data,
          context: {
            contentVersion: content.contentVersion,
            constants: content.catalogue.constants?.data ?? {
              values: {},
              tables: {},
            },
            generator: content.generators
              .get('DE4103')
              ?.get(data.generator ?? '')?.data,
          },
        },
        2026,
      );
      const responses = item.steps.map((step) => ({
        stepId: step.id,
        raw:
          step.answerSpec.type === 'grid-sketch'
            ? z
                .record(z.string(), z.json())
                .parse(
                  registry
                    .get(step.answerSpec.generator)
                    ?.sample(item.seed, item.difficulty)
                    .answers().primary,
                )
            : perfect(step),
        usedHints: 0,
        revealed: false,
        ms: 0,
      }));
      const grade = markItem(item, responses, registry);
      expect(grade.awarded, data.id).toBe(grade.max);
      expect(markItem(item, []).awarded, data.id).toBe(0);
    }
  });
});
