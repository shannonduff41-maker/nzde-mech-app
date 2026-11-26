// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, test } from 'vitest';

import { StudyDatabase } from './db';
import { exportBackup } from './export';
import { prepareImport } from './import';
import { StudyDraftConflict } from './record';
import { createRepositories } from './repositories';
import { createReviewStorage } from './review';
import { reviewDraft } from './review-schema';

import type { ReviewDraft } from './review-schema';
import type { BackupTables } from './schema';

const version = 'review-test';
const lesson = 'DE4101.m01.l01';
const templateId = 'DE4101.m01.t.force';
const now = new Date('2026-11-26T20:00:00.000Z');
const at = now.toISOString();
const startedAt = '2026-11-26T19:59:20.000Z';
const templateTarget = { cardId: templateId, lesson, updatedAt: undefined };
const attempt: Omit<BackupTables['attempts'][number], 'id' | 'uid'> = {
  templateId,
  seed: 42,
  contentVersion: version,
  loId: 'DE4101.LO1',
  skillId: 'DE4101.LO1.s01',
  difficulty: 'core',
  context: 'review',
  timed: false,
  at,
  masteryCredit: 0.8,
  responses: [
    { stepId: 'force', raw: '4 N', usedHints: 1, revealed: false, ms: 5000 },
  ],
  mark: {
    awarded: 1,
    max: 1,
    durationMs: 5000,
    steps: [
      { stepId: 'force', awarded: 1, max: 1, outcome: 'correct', feedback: [] },
    ],
  },
};
const templateDraft: ReviewDraft = {
  kind: 'template',
  cardId: templateId,
  startedAt,
  previousReview: null,
  question: {
    templateId,
    seed: attempt.seed,
    responses: attempt.responses,
    units: { force: 'N' },
    result: attempt.mark,
  },
};

let db: StudyDatabase;
let repo: ReturnType<typeof createRepositories>;
let review: ReturnType<typeof createReviewStorage>;
beforeEach(() => {
  db = new StudyDatabase('review-test', {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  repo = createRepositories(db);
  review = createReviewStorage(db, repo.lesson, repo.attempts.add);
});
afterEach(async () => {
  await db.delete();
});

async function study() {
  await repo.lessonProgress.save({
    lessonId: lesson,
    opened: at,
    completed: at,
    updatedAt: at,
    scrollPosition: 0,
    checkResults: [],
  });
}

test('saves a template attempt, evidence, FSRS state and log and restores all of them from backup', async () => {
  await study();
  const text = await review.save(
    version,
    undefined,
    templateTarget,
    templateDraft,
    { attempt },
  );
  const draft = reviewDraft.parse(JSON.parse(text));
  expect(draft.result?.grade).toBe('Good');
  const saved = await review.snapshot(now, version);
  expect(saved.used).toEqual({ total: 1, fresh: 1 });
  expect(saved.reviewedIds).toEqual([templateId]);
  expect(saved.studied).toEqual(new Set([lesson]));
  expect(saved.states.get(templateId)?.schedule).toMatchObject({
    fsrs: { due: draft.result?.due, reps: 1 },
    seed: 42,
  });
  expect(await repo.reviewLog.byCard(templateId)).toMatchObject([
    { cardId: templateId, at, log: { rating: 3, seed: 42, isNew: true } },
  ]);
  expect(await repo.attempts.list()).toMatchObject([
    { context: 'review', seed: 42 },
  ]);
  expect(await repo.evidence.list()).toMatchObject([{ masteryCredit: 0.8 }]);
  const { json } = await exportBackup(version, db, now);
  const backup = await prepareImport(json, db);
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
  await backup.apply('replace');
  expect(await review.snapshot(now, version)).toEqual(saved);
  expect(await repo.attempts.list()).toHaveLength(1);
  expect(await repo.evidence.list()).toHaveLength(1);
  await review.dismiss(version, templateId, startedAt);
  expect((await review.snapshot(now, version)).drafts).toHaveLength(1);
  await review.dismiss(version, templateId, at);
  expect((await review.snapshot(now, version)).drafts).toEqual([]);
  await review.dismiss(version, templateId, at);
});

test('cap checks run inside submission and preserve the pending card when two tabs compete', async () => {
  await study();
  await repo.profile.save({
    id: 'me',
    name: '',
    officialResults: {},
    settings: { reviewCap: 1 },
    updatedAt: at,
  });
  const target = (slug: string) => ({
    cardId: `DE4101.m01.c.${slug}`,
    lesson,
    updatedAt: undefined,
  });
  const draft = (slug: string): ReviewDraft => ({
    cardId: target(slug).cardId,
    kind: 'concept',
    startedAt,
    previousReview: null,
    answer: '',
    shown: true,
  });
  const first = await review.save(
    version,
    undefined,
    target('first'),
    draft('first'),
  );
  const second = await review.save(
    version,
    undefined,
    target('second'),
    draft('second'),
  );
  await expect(
    review.save(version, undefined, target('first'), draft('first')),
  ).rejects.toBeInstanceOf(StudyDraftConflict);
  const submit = { now, grade: 'Good' } as const;
  const outcomes = await Promise.allSettled([
    review.save(version, first, target('first'), draft('first'), submit),
    review.save(version, second, target('second'), draft('second'), submit),
  ]);
  expect(outcomes.map(({ status }) => status).sort()).toEqual([
    'fulfilled',
    'rejected',
  ]);
  const snapshot = await review.snapshot(now, version);
  expect(
    snapshot.drafts.filter(({ draft }) => draft?.result === undefined),
  ).toHaveLength(1);
  expect(await repo.cards.list()).toHaveLength(1);
  expect(await repo.reviewLog.list()).toHaveLength(1);
});

test('blocks ineligible lessons and premature repeat submissions and rolls back on a failed attempt save', async () => {
  await expect(
    review.save(version, undefined, templateTarget, templateDraft, {
      attempt,
    }),
  ).rejects.toBeInstanceOf(StudyDraftConflict);
  await study();
  const failing = createReviewStorage(db, repo.lesson, () =>
    Promise.reject(new Error('Attempt could not be saved.')),
  );
  await expect(
    failing.save(version, undefined, templateTarget, templateDraft, {
      attempt,
    }),
  ).rejects.toThrow('Attempt could not be saved.');
  expect(await repo.cards.list()).toEqual([]);
  expect(await repo.reviewLog.list()).toEqual([]);
  expect((await review.snapshot(now, version)).drafts).toEqual([]);
  await expect(
    review.save(version, undefined, templateTarget, templateDraft, {
      attempt: { ...attempt, seed: 11 },
    }),
  ).rejects.toThrow('The reviewed question does not match its attempt.');
  await review.save(version, undefined, templateTarget, templateDraft, {
    attempt,
  });
  await review.dismiss(version, templateId, at);
  await expect(
    review.save(
      version,
      undefined,
      { ...templateTarget, updatedAt: at },
      { ...templateDraft, previousReview: at },
      { attempt },
    ),
  ).rejects.toBeInstanceOf(StudyDraftConflict);
});

test('keeps opaque old card records and tolerates unreadable draft JSON', async () => {
  await repo.cards.save({
    cardId: templateId,
    state: { due: at },
    updatedAt: at,
  });
  await repo.lesson.saveDraft(
    templateId,
    `review:${version}`,
    'historical format',
  );
  const snapshot = await review.snapshot(now, version);
  expect(snapshot.states.get(templateId)).toEqual({
    updatedAt: at,
    schedule: undefined,
  });
  expect(snapshot.drafts[0]).toEqual({
    cardId: templateId,
    text: 'historical format',
    draft: undefined,
  });
});
