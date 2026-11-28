// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { ViewResponses } from '../../../content/DE4103/generators/drawing/projections.ts';
import { generator as isoToOrtho } from '../../../content/DE4103/generators/iso-to-ortho.ts';
import { generator as orthoToIso } from '../../../content/DE4103/generators/ortho-to-iso.ts';
import { createGeneratorRegistry } from '../../engine/generators/index.ts';
import { markItem } from '../../engine/marking/index.ts';

import type { ItemInstance } from '../../engine/templates/instantiate.ts';

const registry = createGeneratorRegistry([isoToOrtho]);
const seed = 8675;
const question = isoToOrtho.sample(seed, 'exam');
const exact = ViewResponses.parse(question.answers().primary);

describe('third-angle marking through the practice marker', () => {
  const item = {
    seed,
    constants: {},
    params: {},
    derived: {},
    misconceptionCatalogue: {},
    templateId: 'DE4103.m03.t.iso-to-ortho',
    contentVersion: 'test',
    stemHtml: '',
    difficulty: 'exam',
    steps: [
      {
        id: 'views',
        marks: 3,
        answerSpec: { type: 'grid-sketch', generator: 'iso-to-ortho' },
        expected: null,
        promptHtml: 'Draw three views.',
        followThrough: [],
        misconceptions: [],
      },
    ],
  } satisfies ItemInstance;

  function mark(raw: typeof exact) {
    return markItem(
      item,
      [{ stepId: 'views', raw, usedHints: 0, revealed: false, ms: 0 }],
      registry,
    );
  }

  it('awards 1 for exact, ½ for one missing segment and zero for an empty view', () => {
    expect(mark(exact).awarded).toBe(3);
    const result = mark({ ...exact, top: exact.top.slice(1), right: [] });
    expect(result.awarded).toBe(1.5);
    expect(result.steps[0]?.feedback).toEqual([
      expect.stringMatching(/^Front: 1/),
      expect.stringMatching(/^Top: 0.5/),
      expect.stringMatching(/^Right: 0/),
    ]);
    expect(mark({ front: [], top: [], right: [] }).awarded).toBe(0);
  });

  it('accepts long reverse strokes and counts a wrong line type as one error', () => {
    const unit = (from: number, to: number): (typeof exact.front)[number] => ({
      from: { column: from, row: 0 },
      to: { column: to, row: 0 },
      line: 'visible',
    });
    const base = exact.front.filter(
      ({ from, to }) => from.row === 0 && to.row === 0,
    );
    const end = Math.max(...base.map(({ to }) => to.column));
    const upper = exact.front.filter((edge) => !base.includes(edge));
    const front = [...upper, unit(end, 0)];
    expect(mark({ ...exact, front }).awarded).toBe(3);
    expect(
      mark({
        ...exact,
        front: [...upper, unit(end, 1), { ...unit(1, 0), line: 'hidden' }],
      }).awarded,
    ).toBe(2.5);
  });

  it('requires hidden edges at challenge difficulty', () => {
    const visible = ViewResponses.parse(
      isoToOrtho.sample(seed, 'exam').answers().primary,
    );
    for (const view of Object.values(visible))
      expect(view.length).toBeGreaterThan(1);
    const stripped = {
      front: visible.front.filter(({ line }) => line === 'visible'),
      top: visible.top.filter(({ line }) => line === 'visible'),
      right: visible.right.filter(({ line }) => line === 'visible'),
    };
    expect(mark(stripped).awarded).toBeLessThan(3);
  });

  it('rejects an added hidden edge on the isometric answer', () => {
    const reverse = orthoToIso.fromFixture({
      voxels: [{ x: 0, y: 0, z: 0 }],
      order: ['dashed', 'correct', 'mirror', 'missing'],
    });
    expect(reverse.mark({ option: 'a' }).awarded).toBe(0);
    expect(reverse.mark({ option: 'b' }).awarded).toBe(1);
  });
});
