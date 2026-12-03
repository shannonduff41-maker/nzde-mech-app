import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  assembleExam,
  checkpointPlan,
  countQuestions,
  examChoices,
} from './assembly';
import { assessmentClock, questionTime, timerWarning } from './clock';
import { assessmentReport } from './report';

import type { ExamBlueprint } from '../../content/schema/exam';

const blueprint: ExamBlueprint = {
  paper: 'DE0000',
  durationMinutes: 90,
  readingMinutes: 10,
  totalMarks: 6,
  rules: {
    answerAll: false,
    chooseN: 1,
    closedBook: true,
    calculator: 'approved-scientific',
  },
  formulaSheet: 'sheet.mdx',
  sections: [
    {
      id: 'a',
      title: 'A',
      marks: 4,
      compulsory: true,
      outcomes: ['DE0000.LO1'],
      parts: [
        { pool: ['a', 'b'], marks: 2 },
        { pool: ['a', 'c'], marks: 2 },
      ],
    },
    {
      id: 'b',
      title: 'B',
      marks: 2,
      compulsory: false,
      outcomes: ['DE0000.LO2'],
      parts: [{ pool: ['b', 'c'], marks: 2 }],
    },
    {
      id: 'c',
      title: 'C',
      marks: 2,
      compulsory: false,
      outcomes: ['DE0000.LO2'],
      parts: [{ pool: ['c', 'd'], marks: 2 }],
    },
  ],
};

const fixed = {
  sections: [
    {
      id: 'a',
      items: [
        { template: 'b', seed: 9 },
        { template: 'a', seed: 10 },
      ],
    },
    { id: 'b', items: [{ template: 'c', seed: 11 }] },
    { id: 'c', items: [{ template: 'd', seed: 12 }] },
  ],
};

describe('paper assembly', () => {
  it('replays each seed and finds distinct templates even when pools overlap', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), (seed) => {
        const plan = assembleExam(blueprint, seed);
        expect(assembleExam(blueprint, seed)).toEqual(plan);
        expect(
          new Set(
            plan.flatMap(({ items }) => items.map(({ template }) => template)),
          ).size,
        ).toBe(4);
      }),
    );
    expect(assembleExam(blueprint, 1)).not.toEqual(assembleExam(blueprint, 2));
  });

  it('preserves authored fixed seeds and checks coverage, slot membership and duplicates', () => {
    expect(assembleExam(blueprint, 0, fixed)[0]?.items[0]).toMatchObject({
      template: 'b',
      seed: 9,
      marks: 2,
    });
    expect(() => assembleExam(blueprint, 0, { sections: [] })).toThrow(
      /section/u,
    );
    const invalid = structuredClone(fixed);
    invalid.sections[1]?.items.splice(0, 1, { template: 'd', seed: 1 });
    expect(() => assembleExam(blueprint, 0, invalid)).toThrow(/pool/u);
    invalid.sections[1]?.items.splice(0, 1, { template: 'b', seed: 1 });
    expect(() => assembleExam(blueprint, 0, invalid)).toThrow(/repeat/u);
    const impossible = structuredClone(blueprint);
    impossible.sections.pop();
    impossible.sections.push({
      id: 'd',
      title: 'D',
      marks: 2,
      compulsory: false,
      outcomes: [],
      parts: [{ pool: ['a', 'b'], marks: 2 }],
    });
    expect(() => assembleExam(impossible, 0)).toThrow(/distinct/u);
  });

  it('uses compulsory and selected sections, filling any unused choice with blanks at timeout', () => {
    const plan = assembleExam(blueprint, 0);
    expect(countQuestions(plan, examChoices(blueprint), ['c'], [])).toEqual([
      'a',
      'c',
    ]);
    expect(countQuestions(plan, examChoices(blueprint), [], [])).toEqual([
      'a',
      'b',
    ]);
    expect(
      countQuestions(plan, examChoices(blueprint), ['c', 'b'], []),
    ).toEqual(['a', 'c']);
  });

  it('uses the checkpoint difficulty and weights in the module specification', () => {
    const spec: Parameters<typeof checkpointPlan>[0] = {
      id: 'DE0000.m01',
      title: 'Motion',
      outcomes: ['DE0000.LO1'],
      checkpoint: {
        minutes: 5,
        passPercent: 80,
        items: [{ template: 'x', marks: 3, difficulty: 'exam' }],
      },
    };
    const plan = checkpointPlan(spec, 5);
    expect(plan).toEqual(checkpointPlan(spec, 5));
    expect(plan[0]?.items[0]).toMatchObject({ marks: 3, difficulty: 'exam' });
  });
});

describe('assessment clock', () => {
  const times = { readingEndsAt: 60000, writingEndsAt: 181000 };
  it('uses inclusive transitions and the full writing time after reading', () => {
    expect(assessmentClock(times, 44000)).toEqual({
      phase: 'reading',
      remaining: 16000,
    });
    expect(assessmentClock(times, 60000)).toEqual({
      phase: 'writing',
      remaining: 121000,
    });
    expect(assessmentClock(times, 90001)).toEqual({
      phase: 'writing',
      remaining: 90999,
    });
    expect(assessmentClock(times, 181000)).toEqual({
      phase: 'writing',
      remaining: 0,
    });
    expect(assessmentClock(times, 190000).remaining).toBe(0);
  });

  it('reports the latest threshold crossed and clamps attributed time to writing', () => {
    expect(timerWarning(31 * 60000, 30 * 60000)).toBe(30);
    expect(timerWarning(31 * 60000, 9 * 60000)).toBe(10);
    expect(timerWarning(6 * 60000, 5 * 60000)).toBe(5);
    expect(timerWarning(5 * 60000, 4 * 60000)).toBeUndefined();
    expect(questionTime(times, 0, 44000)).toBe(0);
    expect(questionTime(times, 44000, 90000)).toBe(30000);
    expect(questionTime(times, 90000, 190000)).toBe(91000);
  });
});

describe('assessment report', () => {
  it('sums weighted marks and time by paper, section and outcome', () => {
    const score = fc.record({
      fraction: fc.integer({ min: 0, max: 8 }),
      durationMs: fc.nat(600000),
      weight: fc.integer({ min: 1, max: 80 }),
      section: fc.boolean(),
      outcome: fc.boolean(),
    });
    fc.assert(
      fc.property(fc.array(score, { minLength: 1, maxLength: 25 }), (draws) => {
        const questions = draws.map((draw) => ({
          sectionId: draw.section ? 'a' : 'b',
          outcomeId: draw.outcome ? 'LO1' : 'LO2',
          max: draw.weight / 4,
          awarded: (draw.weight * draw.fraction) / 32,
          durationMs: draw.durationMs,
        }));
        const report = assessmentReport(questions);
        for (const rows of [report.sections, report.outcomes]) {
          for (const key of ['awarded', 'max', 'durationMs'] as const)
            expect(rows.reduce((sum, row) => sum + row[key], 0)).toBe(
              report.total[key],
            );
        }
        expect(report.total.awarded).toBe(
          draws.reduce(
            (sum, draw) => sum + (draw.weight * draw.fraction) / 32,
            0,
          ),
        );
        expect(report.total.durationMs).toBe(
          draws.reduce((sum, draw) => sum + draw.durationMs, 0),
        );
      }),
    );
  });
});
