import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { assembleExam, countQuestions, examChoices } from './assembly';
import { minutesPerMark, targetFinishes } from './clock';
import { assessmentReport, lostMarks } from './report';
import mixed from '../../../content/_sample/DE0000/exams/blueprint-compulsory-plus-five.json';
import seven from '../../../content/_sample/DE0000/exams/blueprint-seven-of-eight.json';
import { ExamBlueprint } from '../../content/schema/exam';

import type { LossCause, StepMark } from '../marking';

const slots = Array.from({ length: 8 }, (_, i) => ({
  id: String(i + 1),
  marks: 10,
}));
const group = { id: 'choice', chooseN: 7, sections: slots.map(({ id }) => id) };

describe('real exam rules', () => {
  it.each([
    [seven, 7],
    [mixed, 6],
  ])('assembles a fictional 70-mark choice format', (input, count) => {
    const blueprint = ExamBlueprint.parse(input);
    const plan = assembleExam(blueprint, 13);
    const ids = countQuestions(plan, examChoices(blueprint), [], []);
    expect(ids).toHaveLength(count);
    expect(
      plan
        .filter(({ id }) => ids.includes(id))
        .reduce((sum, { marks }) => sum + marks, 0),
    ).toBe(70);
    expect(blueprint.durationMinutes).toBe(180);
    expect(blueprint.readingMinutes).toBe(10);
    expect(
      plan.flatMap(({ items }) => items).some(({ marks }) => marks % 1 === 0.5),
    ).toBe(true);
  });

  it('rejects unknown, duplicated and differently weighted choice questions', () => {
    const blueprint = ExamBlueprint.parse(seven);
    const group = blueprint.rules.choiceGroups?.[0];
    if (!group) throw new Error('Missing sample choice group.');
    expect(
      ExamBlueprint.safeParse({
        ...blueprint,
        rules: {
          ...blueprint.rules,
          choiceGroups: [
            {
              ...group,
              sections: ['q1', 'q1', 'unavailable', ...group.sections.slice(3)],
            },
          ],
        },
      }).success,
    ).toBe(false);
    const last = blueprint.sections.at(-1);
    if (!last) throw new Error('Missing sample question.');
    expect(
      ExamBlueprint.safeParse({
        ...blueprint,
        sections: [
          ...blueprint.sections.slice(0, -1),
          {
            ...last,
            marks: 12,
            parts: last.parts.map((part) => ({ ...part, marks: 12 })),
          },
        ],
      }).success,
    ).toBe(false);
  });

  it('takes nominations in order and fills with answered questions in answer order', () => {
    expect(
      countQuestions(
        slots,
        [group],
        ['8', '7', '5'],
        ['2', '6', '4', '1', '3'],
      ),
    ).toEqual(['1', '2', '4', '5', '6', '7', '8']);
    expect(
      countQuestions(slots, [{ ...group, chooseN: 2 }], ['8', '3', '2'], ['1']),
    ).toEqual(['3', '8']);
  });

  it('budgets 180 writing minutes across compulsory and selected questions', () => {
    expect(minutesPerMark(180, 100)).toBe(1.8);
    expect(minutesPerMark(180, 70)).toBeCloseTo(2.57, 2);
    const plan = [
      { id: 'A', marks: 17.5 },
      ...slots.slice(0, 6).map((q) => ({ ...q, marks: 10.5 })),
    ];
    const counted = countQuestions(
      plan,
      [{ ...group, chooseN: 5, sections: plan.slice(1).map(({ id }) => id) }],
      ['6'],
      [],
    );
    const targets = targetFinishes(plan, counted, minutesPerMark(180, 70));
    expect(targets.get('A')).toBe(45 * 60_000);
    expect(targets.get('6')).toBe(180 * 60_000);
    expect(targets.has('5')).toBe(false);
  });

  it('sums exactly the counted half-mark scores', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 20 }), {
          minLength: 8,
          maxLength: 8,
        }),
        fc.shuffledSubarray(group.sections, { minLength: 8 }),
        (scores, order) => {
          const counted = countQuestions(slots, [group], order, []);
          const rows = slots.flatMap(({ id, marks }, i) =>
            counted.includes(id)
              ? [
                  {
                    sectionId: id,
                    outcomeId: 'skill',
                    max: marks,
                    awarded: (scores[i] ?? 0) / 2,
                    durationMs: 0,
                  },
                ]
              : [],
          );
          const report = assessmentReport(rows);
          expect(report.total.max).toBe(70);
          expect(report.total.awarded).toBe(
            rows.reduce((total, row) => total + row.awarded, 0),
          );
        },
      ),
    );
  });

  it.each([
    ['wrong', 'method'],
    ['sigfig-error', 'rounding'],
    ['unit-error', 'unit'],
    ['blank', 'unattempted'],
  ] satisfies [StepMark['outcome'], LossCause][])(
    'classifies a %s step as %s',
    (outcome, cause) => {
      expect(
        lostMarks({ stepId: 'a', outcome, awarded: 0, max: 0.5, feedback: [] }),
      ).toEqual([{ cause, marks: 0.5 }]);
    },
  );

  it('attributes deductions once and identifies unattempted marks', () => {
    expect(
      lostMarks({
        stepId: 'a',
        outcome: 'unit-error',
        awarded: 0,
        max: 1,
        feedback: [],
        deductions: [
          { cause: 'rounding', marks: 0.5 },
          { cause: 'unit', marks: 0.5 },
        ],
      }),
    ).toEqual([
      { cause: 'rounding', marks: 0.5 },
      { cause: 'unit', marks: 0.5 },
    ]);
    expect(
      lostMarks({
        stepId: 'b',
        outcome: 'blank',
        awarded: 0,
        max: 1.5,
        feedback: [],
      }),
    ).toEqual([{ cause: 'unattempted', marks: 1.5 }]);
  });
});
