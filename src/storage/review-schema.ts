import { State } from 'ts-fsrs';

import { count, timestamp } from './lesson-schema';
import { practiceDraft } from './practice-schema';
import { reviewCardId } from './schema';
import { z } from '../content/schema/zod-browser';
import { reviewGrades } from '../engine/srs/grade';

const seed = count.max(0xffffffff);

export const reviewSchedule = z.strictObject({
  fsrs: z.strictObject({
    due: timestamp,
    last_review: timestamp,
    state: z.enum(State),
    stability: z.number().nonnegative(),
    difficulty: z.number().nonnegative(),
    elapsed_days: count,
    scheduled_days: count,
    learning_steps: count,
    reps: count,
    lapses: count,
  }),
  seed: seed.optional(),
});

export const reviewResult = z.strictObject({
  grade: z.enum(reviewGrades),
  at: timestamp,
  due: timestamp,
});

const draftFields = {
  cardId: reviewCardId,
  startedAt: timestamp,
  previousReview: timestamp.nullable(),
  result: reviewResult.optional(),
};

export const reviewDraft = z.discriminatedUnion('kind', [
  z.strictObject({
    ...draftFields,
    kind: z.literal('concept'),
    answer: z.string(),
    shown: z.boolean(),
  }),
  z.strictObject({
    ...draftFields,
    kind: z.literal('template'),
    question: practiceDraft,
  }),
]);

export type ReviewDraft = z.infer<typeof reviewDraft>;
export type ReviewResult = z.infer<typeof reviewResult>;
