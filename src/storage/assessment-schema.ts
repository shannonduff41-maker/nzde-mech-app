import { count, markLoss, markResult, text } from './lesson-schema';
import { ModuleId } from '../content/schema/identifiers';
import { z } from '../content/schema/zod-browser';

const score = z.strictObject({
  awarded: z.number().nonnegative(),
  max: z.number().nonnegative(),
  durationMs: count,
});
const scoreRow = score.extend({ id: text });

/** Backup-compatible state carried by timed assessment rows. */
export const assessmentSession = z
  .strictObject({
    revision: count,
    moduleId: ModuleId.optional(),
    startedAt: count,
    readingEndsAt: count,
    writingEndsAt: count,
    question: count,
    visitedAt: count,
    itemTimes: z.record(text, count),
    units: z.record(text, z.record(text, z.string())),
    flags: z.array(text),
    selected: z.array(text),
    answerOrder: z.array(text).optional(),
    ahead: z.boolean(),
    lockedAt: count.optional(),
    autoSubmitted: z.boolean().optional(),
    rubric: z.record(text, z.record(text, z.array(z.string()))),
    itemMarks: z.record(text, markResult).optional(),
    report: z
      .strictObject({
        total: score,
        sections: z.array(scoreRow),
        outcomes: z.array(scoreRow),
        questions: z
          .array(scoreRow.extend({ counted: z.boolean(), targetMs: count }))
          .optional(),
        losses: z.array(markLoss).optional(),
      })
      .optional(),
    checkpointPass: z.number().min(0).max(100).optional(),
  })
  .refine(
    (session) =>
      session.startedAt <= session.readingEndsAt &&
      session.readingEndsAt < session.writingEndsAt &&
      session.visitedAt >= session.startedAt &&
      (session.lockedAt === undefined ||
        (session.lockedAt >= session.readingEndsAt &&
          session.lockedAt <= session.writingEndsAt)),
    'Assessment timestamps must follow the reading and writing windows.',
  );
