// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { expect, it } from 'vitest';

import { assessmentRevision } from './assessment';
import { StudyDatabase } from './db';
import { exportBackup } from './export';
import { prepareImport } from './import';
import { practiceMistakes } from './mistakes';
import { StudyDraftConflict } from './record';
import { createRepositories } from './repositories';

import type {
  AssessmentCompletion,
  AssessmentDraft,
  AssessmentStart,
} from './assessment';
import type { BackupTables } from './schema';

const startedAt = Date.parse('2026-11-27T00:00:00.000Z');
const at = new Date(startedAt + 60_000).toISOString();
const start: AssessmentStart = {
  paper: 'DE0000',
  mockId: 'checkpoint',
  seed: 42,
  contentVersion: 'assessment-test',
  phase: 'writing',
  remainingMs: 120_000,
  updatedAt: new Date(startedAt).toISOString(),
  responses: {},
  session: {
    moduleId: 'DE0000.m01',
    startedAt,
    readingEndsAt: startedAt,
    writingEndsAt: startedAt + 120_000,
    question: 0,
    visitedAt: startedAt,
    revision: 0,
    units: {},
    flags: [],
    selected: [],
    itemTimes: {},
    ahead: false,
    rubric: {},
  },
};

const mark = { awarded: 1, max: 1, steps: [], durationMs: 60_000 };
const completion: AssessmentCompletion = {
  attempts: [
    {
      templateId: 'DE0000.m01.t.velocity',
      seed: 900,
      contentVersion: start.contentVersion,
      loId: 'DE0000.LO1',
      skillId: 'DE0000.LO1.s01',
      difficulty: 'exam',
      responses: [
        {
          stepId: 'velocity',
          raw: '4 m/s',
          usedHints: 0,
          revealed: false,
          ms: 0,
        },
      ],
      mark,
      masteryCredit: 1,
      context: 'checkpoint',
      timed: true,
      at,
    },
  ],
  checkpoint: { moduleId: 'DE0000.m01', percent: 100, passed: true, at },
};

it('serialises competing writes and atomically backs up the assessment, attempts and evidence', async () => {
  const db = new StudyDatabase('assessment-test', {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  try {
    const repo = createRepositories(db);
    const draft = await repo.assessment.start(start);
    expect(await practiceMistakes(undefined, db)).toEqual([]);
    const mistake: BackupTables['mistakes'][number] = {
      id: `${draft.uid}:q1-1:velocity:unit`,
      examUid: draft.uid,
      questionId: 'q1-1',
      stepId: 'velocity',
      templateId: 'DE0000.m01.t.velocity',
      skillId: 'DE0000.LO1.s01',
      seed: 900,
      cause: 'unit',
      marks: 0.5,
      at,
    };
    const completed = { ...completion, mistakes: [mistake] };
    const original = assessmentRevision(draft);
    await expect(repo.assessment.start(start)).rejects.toBeInstanceOf(
      StudyDraftConflict,
    );
    const updated = {
      ...draft,
      session: { ...draft.session, flags: ['q1-1'] },
    };
    const revision = await repo.assessment.save(original, updated);
    await expect(
      repo.assessment.save(original, updated),
    ).rejects.toBeInstanceOf(StudyDraftConflict);
    const finished: AssessmentDraft = {
      ...updated,
      phase: 'submitted',
      remainingMs: 0,
      updatedAt: at,
      results: { 'DE0000.m01': mark },
      session: { ...updated.session, lockedAt: startedAt + 60_000 },
    };
    const attempt = completion.attempts[0];
    if (!attempt) throw new Error('Missing attempt fixture.');
    await expect(
      repo.assessment.save(revision, finished, {
        ...completed,
        attempts: [attempt, { ...attempt, masteryCredit: 2 }],
      }),
    ).rejects.toThrow();
    expect(await repo.attempts.list()).toEqual([]);
    expect(await repo.evidence.list()).toEqual([]);
    expect(await repo.checkpoints.list()).toEqual([]);
    expect(await practiceMistakes(undefined, db)).toEqual([]);
    expect(
      await repo.assessment.load(
        start.paper,
        start.mockId,
        start.session.moduleId,
      ),
    ).toMatchObject({ phase: 'writing', session: { flags: ['q1-1'] } });

    await repo.assessment.save(revision, finished, completed);
    await expect(
      repo.assessment.save(revision, finished, completed),
    ).rejects.toBeInstanceOf(StudyDraftConflict);
    expect(await practiceMistakes(undefined, db)).toEqual([mistake]);
    const { json } = await exportBackup(start.contentVersion, db, new Date(at));
    const backup = await prepareImport(json, db);
    await db.transaction('rw', db.tables, async () => {
      await Promise.all(db.tables.map((table) => table.clear()));
    });
    expect(await practiceMistakes(undefined, db)).toEqual([]);
    await backup.apply('replace');
    expect(await practiceMistakes(undefined, db)).toEqual([mistake]);
    await backup.apply('merge');
    expect(await db.mistakes.toArray()).toEqual([mistake]);
    expect(
      await repo.assessment.load(
        start.paper,
        start.mockId,
        start.session.moduleId,
      ),
    ).toMatchObject({
      phase: 'submitted',
      results: finished.results,
      session: {
        readingEndsAt: startedAt,
        writingEndsAt: startedAt + 120_000,
        revision: 2,
      },
    });
    expect(await repo.checkpoints.list()).toMatchObject([
      completion.checkpoint,
    ]);
    expect(await repo.attempts.list()).toMatchObject(completion.attempts);
    expect(await repo.evidence.list()).toMatchObject([
      { scoreFraction: 1, masteryCredit: 1, timed: true },
    ]);
  } finally {
    await db.delete();
  }
});

it('offers the latest outstanding mistake per skill and retains a resumed fix-it', async () => {
  const db = new StudyDatabase('mistake-practice-test', {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  try {
    const repo = createRepositories(db);
    const draft = await repo.assessment.start(start);
    const attempt = completion.attempts[0];
    if (!attempt) throw new Error('Missing attempt fixture.');
    const mistake = {
      id: 'first',
      examUid: draft.uid,
      questionId: 'q1-1',
      stepId: 'velocity',
      templateId: attempt.templateId,
      skillId: attempt.skillId,
      seed: 900,
      cause: 'method',
      marks: 0.5,
      at,
    } satisfies BackupTables['mistakes'][number];
    const newerAt = new Date(startedAt + 65_000).toISOString();
    const lateMistake = { ...mistake, id: 'newer', at: newerAt };
    const other = { ...mistake, id: 'other-skill', skillId: 'DE0000.LO1.s02' };
    await db.mistakes.bulkAdd([mistake, lateMistake, other]);
    await repo.attempts.add({ ...attempt, at: newerAt, context: 'review' });
    expect(await practiceMistakes(undefined, db)).toEqual([lateMistake, other]);
    expect(await practiceMistakes(mistake.id, db)).toEqual([mistake, other]);

    await repo.attempts.add({
      ...attempt,
      at: newerAt,
      context: 'practice',
      additionalSkills: [other.skillId],
    });
    await repo.attempts.add({ ...attempt, context: 'practice' });
    expect(await practiceMistakes(undefined, db)).toEqual([]);
    expect(await practiceMistakes(mistake.id, db)).toEqual([mistake]);
  } finally {
    await db.delete();
  }
});
