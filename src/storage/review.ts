import { requestPersistence } from './browser-storage';
import { parseRecord, StudyDraftConflict } from './record';
import { studyDatabase, studyRepositories } from './repositories';
import { reviewDraft, reviewSchedule } from './review-schema';
import { attemptInput, cardRow, reviewLogRow } from './schema';
import { reviewGrade } from '../engine/srs/grade';
import { reviewDay, reviewLimits, reviewUsage } from '../engine/srs/queue';
import { scheduleReview } from '../engine/srs/schedule';

import type { StudyDatabase } from './db';
import type { createLessonStorage } from './lesson';
import type { ReviewDraft } from './review-schema';
import type { ReviewGrade } from '../engine/srs/grade';
import type { z } from 'zod';

type AttemptInput = z.infer<typeof attemptInput>;
type ReviewTarget = {
  cardId: string;
  lesson: string;
  updatedAt: string | undefined;
};
type Completion = { grade: ReviewGrade; now: Date } | { attempt: AttemptInput };
function readDraft(text: string | undefined) {
  if (text === undefined) return undefined;
  try {
    return reviewDraft.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}

const newLog = reviewLogRow.omit({ id: true });

function readSchedule(state: unknown) {
  return reviewSchedule.safeParse(state).data;
}

/** Save review drafts and commit each FSRS transition, log and template attempt together. */
export function createReviewStorage(
  db: StudyDatabase,
  drafts: ReturnType<typeof createLessonStorage>,
  addAttempt: (input: AttemptInput) => Promise<number>,
) {
  const artefact = (version: string) => `review:${version}`;
  const getDraft = (version: string, cardId: string) =>
    drafts.getDraft(cardId, artefact(version));

  async function budget(now: Date) {
    // Even the longest Auckland calendar day is 25 hours.
    const earliest = new Date(now.getTime() - 90_000_000).toISOString();
    const [profile, logs] = await Promise.all([
      db.profile.get('me'),
      db.reviewLog.filter(({ at }) => at >= earliest).toArray(),
    ]);
    const today = reviewDay(now);
    return {
      limits: reviewLimits(profile?.settings),
      showRailContext: profile?.settings.showRailContext !== false,
      reviewedIds: logs
        .filter(({ at }) => reviewDay(new Date(at)) === today)
        .sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id)
        .map(({ cardId }) => cardId),
      used: reviewUsage(
        logs.map(({ at, log }) => ({ at, isNew: log.isNew === true })),
        now,
      ),
    };
  }

  return {
    async snapshot(now: Date, version: string) {
      return db.transaction(
        'r',
        [db.profile, db.reviewLog, db.cards, db.lessonProgress, db.drafts],
        async () => {
          const [progress, cards, rows, allowance] = await Promise.all([
            db.lessonProgress.toArray(),
            db.cards.toArray(),
            db.drafts
              .filter(({ artefactId }) => artefactId === artefact(version))
              .toArray(),
            budget(now),
          ]);
          const latest = new Map<string, string>();
          for (const { caseId, text } of rows.sort(
            (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id,
          )) {
            if (!latest.has(caseId)) latest.set(caseId, text);
          }
          return {
            studied: new Set(
              progress.flatMap(({ lessonId, completed }) =>
                completed ? [lessonId] : [],
              ),
            ),
            states: new Map(
              cards.map(({ cardId, updatedAt, state }) => [
                cardId,
                { updatedAt, schedule: readSchedule(state) },
              ]),
            ),
            drafts: [...latest].map(([cardId, text]) => {
              const draft = readDraft(text);
              return {
                cardId,
                text,
                draft: draft?.cardId === cardId ? draft : undefined,
              };
            }),
            ...allowance,
          };
        },
      );
    },
    async save(
      version: string,
      previous: string | undefined,
      target: ReviewTarget,
      draft: ReviewDraft,
      completion?: Completion,
    ) {
      const validated = parseRecord(reviewDraft, draft);
      const text = await db.transaction(
        'rw',
        [
          db.drafts,
          db.cards,
          db.reviewLog,
          db.lessonProgress,
          db.profile,
          db.attempts,
          db.evidence,
        ],
        async () => {
          const current = await getDraft(version, target.cardId);
          if (
            current?.text !== previous ||
            target.cardId !== validated.cardId ||
            validated.previousReview !== (target.updatedAt ?? null) ||
            validated.result
          )
            throw new StudyDraftConflict();
          if (completion) {
            const attempt =
              'attempt' in completion
                ? parseRecord(attemptInput, completion.attempt)
                : undefined;
            const now =
              'now' in completion
                ? completion.now
                : new Date(completion.attempt.at);
            const at = now.toISOString();
            if (
              validated.kind === 'template' &&
              (!attempt ||
                attempt.context !== 'review' ||
                attempt.contentVersion !== version ||
                attempt.seed !== validated.question.seed ||
                attempt.templateId !== validated.question.templateId ||
                !validated.question.result)
            )
              throw new Error(
                'The reviewed question does not match its attempt.',
              );
            if (validated.kind === 'concept' && attempt)
              throw new Error(
                'A concept review cannot save a question attempt.',
              );
            const grade =
              'grade' in completion
                ? completion.grade
                : reviewGrade(
                    completion.attempt.mark,
                    completion.attempt.responses,
                    now.getTime() - Date.parse(validated.startedAt),
                  );
            const [row, progress, { limits, used }] = await Promise.all([
              db.cards.get(target.cardId),
              db.lessonProgress.get(target.lesson),
              budget(now),
            ]);
            const schedule = readSchedule(row?.state);
            const isNew = schedule === undefined;
            if (
              row?.updatedAt !== target.updatedAt ||
              !progress?.completed ||
              (schedule && schedule.fsrs.due > at) ||
              used.total >= limits.total ||
              (isNew && used.fresh >= limits.fresh)
            )
              throw new StudyDraftConflict();

            const { card, log } = scheduleReview(schedule?.fsrs, grade, now);
            const due = card.due.toISOString();
            const seed =
              validated.kind === 'template'
                ? validated.question.seed
                : undefined;
            const { fsrs } = parseRecord(reviewSchedule, {
              fsrs: { ...card, due, last_review: at },
              seed,
            });
            await db.cards.put(
              parseRecord(cardRow, {
                cardId: target.cardId,
                updatedAt: at,
                state: { fsrs, ...(seed === undefined ? {} : { seed }) },
              }),
            );
            await db.reviewLog.add(
              parseRecord(newLog, {
                cardId: target.cardId,
                uid: crypto.randomUUID(),
                at,
                log: {
                  ...log,
                  due: log.due.toISOString(),
                  review: at,
                  isNew,
                  ...(seed === undefined ? {} : { seed }),
                },
              }),
            );
            if (attempt) await addAttempt(attempt);
            validated.result = { grade, at, due };
          }
          const text = JSON.stringify(validated);
          await drafts.saveDraft(target.cardId, artefact(version), text);
          return text;
        },
      );
      void requestPersistence();
      return text;
    },
    async dismiss(version: string, cardId: string, at: string) {
      await db.transaction('rw', db.drafts, async () => {
        const row = await getDraft(version, cardId);
        if (!row) return;
        const saved = readDraft(row.text);
        if (saved?.cardId === cardId && saved.result?.at === at)
          await db.drafts.delete(row.id);
      });
    },
  };
}

export const reviewRepository = createReviewStorage(
  studyDatabase,
  studyRepositories.lesson,
  studyRepositories.attempts.add,
);
