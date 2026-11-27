// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  checkGenerated,
  checkGeneratorGolden,
  firstDifference,
} from './accuracy.ts';
import {
  bindGenerator,
  createGeneratorRegistry,
  defineGenerator,
} from './index.ts';
import template from '../../../content/_sample/DE0000/modules/m01-motion/templates/speed-concept.json';
import {
  generator,
  rectCentroid,
} from '../../../content/_sample/generators/rect-centroid.ts';
import { QuestionTemplate } from '../../content/schema/question.ts';
import { markItem } from '../marking/index.ts';
import { instantiate } from '../templates/instantiate.ts';

const params = z.strictObject({
  widthMm: z.number(),
  baseMm: z.number(),
  legMm: z.number(),
  riseMm: z.number(),
});
const registration = (override: Partial<typeof rectCentroid>) =>
  defineGenerator({ ...rectCentroid, ...override }, params);

describe('generator verification', () => {
  it('binds only templates that declare a generator and carry a catalogue context', () => {
    const schema = QuestionTemplate.parse(template);
    const registry = createGeneratorRegistry([generator]);
    expect(bindGenerator(schema, registry)).toBe(schema);
    const authored = { ...schema, generator: generator.id };
    expect(bindGenerator(authored, registry)).toBe(authored);
    const contextual = {
      ...authored,
      context: {
        contentVersion: 'test',
        constants: { values: {}, tables: {} },
      },
    };
    expect(bindGenerator(contextual, registry).context?.generator).toBe(
      generator,
    );
  });

  it('identifies the generator, seed, difficulty, coordinate, values and tolerance for a broken check', () => {
    const broken = registration({
      independentCheck(p) {
        return { ...rectCentroid.independentCheck(p), yMm: -1 };
      },
      equal: () => true,
    });
    expect(() => {
      checkGenerated(broken, 42, 'core');
    }).toThrow(
      /rect-centroid seed 42 \(core\): solve and independentCheck disagree at \$\.yMm.*received -1.*relative tolerance 1e-9/u,
    );
  });

  it('checks relative differences at the scale of the answer, including zero', () => {
    expect(firstDifference(1e-12, 1.0000000005e-12)).toBeUndefined();
    expect(firstDifference(1e-12, 1.000000002e-12)).toContain('1e-9');
    expect(firstDifference(0, 1e-20)).toContain('received 1e-20');
    expect(firstDifference(['left', 'up'], ['up', 'left'])).toContain('$[0]');
    expect(firstDifference({ x: 1 }, { y: 1 })).toContain('received (missing)');
    expect(firstDifference({ x: 1 }, { x: 1, y: 2 })).toContain(
      'expected (missing)',
    );
    expect(firstDifference([1, null], [1, null])).toBeUndefined();
    expect(firstDifference([1], [1, 2])).toContain('received [1,2]');
    expect(firstDifference(Infinity, Infinity)).toContain('Infinity');
  });

  it('rejects vacuous perfect marks and non-serialisable render output', () => {
    expect(() => {
      checkGenerated(
        registration({
          mark: () => ({ awarded: 0, max: 0, steps: [], durationMs: 0 }),
        }),
        4,
        'intro',
      );
    }).toThrow(/0\/0 for the perfect answer/u);
    expect(() => {
      checkGenerated(
        registration({
          render: () => ({
            stem: 'Plate',
            diagram: { component: 'shape', props: { value: Infinity } },
          }),
        }),
        4,
        'intro',
      );
    }).toThrow(/render.*diagram\.props\.value/u);
  });

  it('rejects render data lost in serialisation or changed on replay', () => {
    expect(() => {
      checkGenerated(
        registration({
          render: () => ({
            stem: 'Plate',
            diagram: { component: 'plate', props: { x: -0 } },
          }),
        }),
        5,
        'intro',
      );
    }).toThrow('render changed after a JSON round trip.');
    let stem = 0;
    expect(() => {
      checkGenerated(
        registration({
          render: () => ({ stem: String(stem++) }),
        }),
        5,
        'intro',
      );
    }).toThrow('render changed when replaying the seed.');
  });

  it('rejects a failed author equality check and a bad golden answer', () => {
    expect(() => {
      checkGenerated(registration({ equal: () => false }), 5, 'intro');
    }).toThrow('equal rejected solve');
    const p = { widthMm: 100, baseMm: 40, legMm: 0, riseMm: 0 };
    expect(() => {
      checkGeneratorGolden(
        generator,
        { params: p, expected: { xMm: 0, yMm: 20, offsetMm: 10 } },
        1,
      );
    }).toThrow(
      /rect-centroid golden case 2: golden answer disagrees with solve at \$\.xMm/u,
    );
  });

  it('looks up generators by ID and rejects duplicates', () => {
    const registry = createGeneratorRegistry([generator]);
    expect(registry.get(generator.id)).toBe(generator);
    expect(registry.get('missing')).toBeUndefined();
    expect(() => createGeneratorRegistry([generator, generator])).toThrow(
      'Duplicate generator ID "rect-centroid".',
    );
  });

  it('adapts generator marks to the template step scale using the item seed and difficulty', () => {
    const registry = createGeneratorRegistry([generator]);
    const source = QuestionTemplate.parse({
      ...template,
      difficulty: 'core',
      quick: false,
      steps: [
        {
          id: 'centroid',
          prompt: 'Locate the centroid.',
          workedSolution: 'Use the first moments of area.',
          marks: 5,
          answer: { type: 'grid-sketch', generator: generator.id },
        },
      ],
    });
    const item = instantiate(source, 5);
    const model = generator
      .sample(item.seed, item.difficulty)
      .answers().primary;
    const raw = z.record(z.string(), z.json()).parse(model);
    const responses = [
      { stepId: 'centroid', raw, usedHints: 0, revealed: false, ms: 0 },
    ];
    expect(markItem(item, responses, registry)).toMatchObject({
      awarded: 5,
      max: 5,
      steps: [{ outcome: 'correct' }],
    });
    expect(markItem(item, responses, createGeneratorRegistry([])).awarded).toBe(
      0,
    );
  });

  it('gives follow-through for a correct local coordinate using the submitted datum', () => {
    const p = { widthMm: 100, baseMm: 40, legMm: 0, riseMm: 0 };
    const full = rectCentroid.mark(p, rectCentroid.solve(p));
    expect(full.awarded).toBe(3);
    const partial = rectCentroid.mark(p, { xMm: 50, yMm: 21, offsetMm: 11 });
    expect(partial.steps.map(({ outcome }) => outcome)).toEqual([
      'correct',
      'wrong',
      'follow-through',
    ]);
    expect(partial.awarded).toBe(2);
    const wrong = rectCentroid.mark(p, { xMm: 100, yMm: 40, offsetMm: 40 });
    expect(wrong.awarded).toBe(0);
    expect(wrong.steps[0]?.outcome).toBe('misconception');
    expect(rectCentroid.mark(p, null).steps[0]?.outcome).toBe('blank');
  });
});
