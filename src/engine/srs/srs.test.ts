import fc from 'fast-check';
import { expect, test } from 'vitest';

import { matchConcept, reviewGrade } from './grade';
import {
  buildReviewQueue,
  reviewDay,
  reviewLimits,
  reviewUsage,
} from './queue';
import { scheduleReview } from './schedule';

import type { ReviewGrade } from './grade';
import type { ReviewCandidate } from './queue';
import type { MarkResult, Response } from '../marking';

const now = new Date('2026-03-01T07:00:00.000Z');

const response = (
  stepId: string,
  changes: Partial<Response> = {},
): Response => ({
  stepId,
  raw: '1',
  revealed: false,
  usedHints: 0,
  ms: 0,
  ...changes,
});
const marks = (first: number, second: number): MarkResult => ({
  awarded: first + second,
  max: 2,
  durationMs: 0,
  steps: [first, second].map((awarded, index) => ({
    stepId: String(index),
    awarded,
    max: 1,
    outcome: awarded ? 'correct' : 'wrong',
    feedback: [],
  })),
});

test('maps recall marks, elapsed time, hints and revealed steps to FSRS grades', () => {
  expect(reviewGrade(marks(0, 0), [], 0)).toBe('Again');
  expect(reviewGrade(marks(0, 1), [], 0)).toBe('Hard');
  expect(reviewGrade(marks(1, 1), [], 60_000)).toBe('Easy');
  expect(reviewGrade(marks(1, 1), [], 60_001)).toBe('Good');
  expect(reviewGrade(marks(1, 1), [response('0', { usedHints: 1 })], 0)).toBe(
    'Good',
  );
  expect(reviewGrade(marks(1, 1), [response('0', { revealed: true })], 0)).toBe(
    'Again',
  );
  expect(reviewGrade(marks(1, 0), [response('0', { revealed: true })], 0)).toBe(
    'Again',
  );
  expect(
    reviewGrade(
      marks(0, 1),
      [response('0', { revealed: true }), response('0'), response('1')],
      0,
    ),
  ).toBe('Hard');
  expect(
    matchConcept('  Metres   per second ', ['m/s', 'metres per second']),
  ).toBe(true);
  expect(matchConcept('', ['m/s'])).toBe(false);
});

const candidate = (
  lesson: string,
  suffix: string,
  due?: string,
  lapsed = false,
): ReviewCandidate => ({
  id: `${lesson}.${suffix}`,
  lesson,
  ...(due ? { due, lapsed } : {}),
});
const prior = '2026-02-28T07:00:00.000Z';
const future = '2026-03-02T07:00:00.000Z';

test('interleaves papers and modules within priority groups, ignoring unfinished lessons', () => {
  const studied = new Set(['A.m1.l1', 'A.m2.l1', 'B.m1.l1']);
  const cards = [
    candidate('A.m1.l1', 'new'),
    candidate('A.m1.l1', 'due-a', prior),
    candidate('A.m1.l1', 'due-b', prior),
    candidate('A.m2.l1', 'due-a', prior),
    candidate('A.m2.l1', 'lapsed', now.toISOString(), true),
    candidate('B.m1.l1', 'due-a', prior),
    candidate('B.m1.l1', 'due-b', prior),
    candidate('B.m1.l1', 'future', future),
    candidate('B.m1.l2', 'unseen'),
    candidate('B.m1.l2', 'due-unseen', prior),
  ];
  expect(
    buildReviewQueue(cards, studied, now, reviewLimits(), {
      total: 0,
      fresh: 0,
    }).map(({ id }) => id),
  ).toEqual([
    'A.m2.l1.lapsed',
    'B.m1.l1.due-a',
    'A.m1.l1.due-a',
    'B.m1.l1.due-b',
    'A.m2.l1.due-a',
    'A.m1.l1.due-b',
    'A.m1.l1.new',
  ]);
});

test('a rebuilt queue rotates past the papers and modules already reviewed today', () => {
  const lessons = ['A.m1.l1', 'A.m2.l1', 'B.m1.l1', 'C.m1.l1'];
  const cards = lessons.flatMap((lesson) => [
    candidate(lesson, '1', prior),
    candidate(lesson, '2', prior),
  ]);
  expect(
    buildReviewQueue(
      cards,
      new Set(lessons),
      now,
      reviewLimits(),
      { total: 2, fresh: 0 },
      ['A.m1.l1', 'B.m1.l1'],
    )
      .slice(0, 3)
      .map(({ lesson }) => lesson),
  ).toEqual(['C.m1.l1', 'A.m2.l1', 'B.m1.l1']);
});

test('the Auckland date handles midnight and the repeated hour at the end of daylight saving', () => {
  expect(reviewDay(new Date('2026-04-04T10:59:59Z'))).toBe('2026-04-04');
  expect(reviewDay(new Date('2026-04-04T11:00:00Z'))).toBe('2026-04-05');
  expect(
    reviewUsage(
      [
        { at: '2026-04-04T10:59:59Z', isNew: true },
        { at: '2026-04-04T13:30:00Z', isNew: true },
        { at: '2026-04-04T14:30:00Z', isNew: false },
        { at: '2026-04-05T12:00:00Z', isNew: true },
      ],
      new Date('2026-04-04T14:31:00Z'),
    ),
  ).toEqual({ total: 2, fresh: 1 });
  expect(reviewLimits({ reviewCap: '3', newCardLimit: -1 })).toEqual({
    total: 30,
    fresh: 10,
  });
  expect(reviewLimits({ reviewCap: 4, newCardLimit: 0 })).toEqual({
    total: 4,
    fresh: 0,
  });
});

test('the total and new-card caps include already logged reviews', () => {
  fc.assert(
    fc.property(
      fc.array(fc.constantFrom('new', 'future', 'due', 'lapsed', 'unseen'), {
        maxLength: 120,
      }),
      fc.nat(50),
      fc.nat(30),
      fc.nat(55),
      fc.nat(35),
      (kinds, total, fresh, used, introduced) => {
        const candidates = kinds.map((kind, index) =>
          candidate(
            kind === 'unseen' ? 'A.m2.l1' : 'A.m1.l1',
            String(index),
            kind === 'future'
              ? future
              : kind === 'due' || kind === 'lapsed'
                ? prior
                : undefined,
            kind === 'lapsed',
          ),
        );
        const cards = buildReviewQueue(
          candidates,
          new Set(['A.m1.l1']),
          now,
          { total, fresh },
          { total: used, fresh: introduced },
        );
        const due = kinds.filter(
          (kind) => kind === 'due' || kind === 'lapsed',
        ).length;
        const eligibleNew = kinds.filter((kind) => kind === 'new').length;
        const remaining = Math.max(0, total - used);
        expect(cards.length).toBe(
          Math.min(
            remaining,
            due + Math.min(eligibleNew, Math.max(0, fresh - introduced)),
          ),
        );
        expect(
          cards.filter(({ due }) => due === undefined).length,
        ).toBeLessThanOrEqual(Math.max(0, fresh - introduced));
        expect(
          cards.every(
            (card) => card.lesson === 'A.m1.l1' && card.due !== future,
          ),
        ).toBe(true);
      },
    ),
    { numRuns: 500 },
  );
});

test('replays 60 days with an injected clock and a mix of grades', async () => {
  const grades: ReviewGrade[] = [
    'Easy',
    'Again',
    'Hard',
    'Good',
    'Good',
    'Good',
    'Easy',
  ];
  let card: ReturnType<typeof scheduleReview>['card'] | undefined;
  let reviews = 0;
  const days = Array.from({ length: 60 }, (_, day) => {
    const clock = new Date(now.getTime() + day * 86_400_000);
    const date = reviewDay(clock);
    if (card && card.due > clock) return { date };
    const grade = grades[reviews++ % grades.length] ?? 'Good';
    const next = scheduleReview(card, grade, clock);
    expect(next.card.due.getTime()).toBeGreaterThan(clock.getTime());
    expect(next.card.reps).toBe(reviews);
    expect(next.log.review.toISOString()).toBe(clock.toISOString());
    card = next.card;
    return { date, grade, due: card.due.toISOString(), lapses: card.lapses };
  });
  expect(reviews).toBeGreaterThan(6);
  expect(card?.lapses).toBeGreaterThan(0);
  await expect(JSON.stringify(days, null, 2) + '\n').toMatchFileSnapshot(
    './60-day-review.json',
  );
});
