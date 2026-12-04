// @vitest-environment node
import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { backupFormat, readBackup } from './backup-format';
import { checksum } from './checksum';
import { StudyDatabase } from './db';
import { exportBackup } from './export';
import { prepareImport } from './import';
import { createRepositories } from './repositories';
import { backupTables } from './schema';

import type { BackupTables } from './schema';

const at = '2026-11-21T11:15:00.000Z';
const earlier = '2026-11-21T10:00:00.000Z';
const later = '2026-11-22T12:30:00.000Z';
const templateId = 'DE4101.m01.t.force';
const lessonId = 'DE4101.m01.l01';
const loId = 'DE4101.LO1';
const skillId = 'DE4101.LO1.s01';
const cardId = 'DE4101.m01.c.force';

const note = {
  lessonId,
  text: 'Check the direction.',
  bookmarked: true,
  updatedAt: at,
};
const mark: BackupTables['attempts'][number]['mark'] = {
  awarded: 2,
  max: 4,
  steps: [
    {
      stepId: 'force',
      awarded: 2,
      max: 4,
      outcome: 'partial',
      feedback: ['Include the direction.'],
    },
  ],
  durationMs: 1230,
};

const attempt: Omit<BackupTables['attempts'][number], 'id' | 'uid'> = {
  templateId,
  seed: 42,
  contentVersion: 'sample-content',
  loId,
  skillId,
  additionalSkills: ['DE4101.LO2.s01', skillId],
  difficulty: 'core',
  responses: [
    { stepId: 'force', raw: '50 N', usedHints: 1, revealed: false, ms: 1230 },
  ],
  mark,
  masteryCredit: 0.4,
  timed: true,
  ahead: false,
  context: 'review',
  at,
};

let db: StudyDatabase;
let repo: ReturnType<typeof createRepositories>;

beforeEach(() => {
  db = new StudyDatabase('test-storage', {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  repo = createRepositories(db);
});

afterEach(async () => {
  await db.delete();
});

async function snapshot() {
  return backupTables.parse(
    Object.fromEntries(
      await Promise.all(
        db.tables.map(async (table): Promise<[string, unknown]> => [
          table.name,
          await table.toArray(),
        ]),
      ),
    ),
  );
}

async function seed() {
  await repo.profile.save({
    id: 'me',
    name: 'Learner',
    planStart: '2026-11-01',
    planEnd: '2030-01-01',
    officialResults: { DE4102: { passed: true, percent: 83 } },
    settings: { reviewCap: 20 },
    updatedAt: at,
  });
  await repo.attempts.add(attempt);
  await repo.cards.save({
    cardId,
    state: { due: later, stability: 2.5, learning_steps: 1 },
    updatedAt: at,
  });
  await repo.reviewLog.save({ cardId, log: { rating: 3, review: at }, at });
  await repo.lessonProgress.save({
    lessonId,
    opened: earlier,
    completed: undefined,
    scrollPosition: 75,
    checkResults: [mark],
    updatedAt: at,
  });
  await repo.checkpoints.save({
    moduleId: 'DE4101.m01',
    percent: 80,
    passed: true,
    at,
  });
  await repo.exams.save({
    paper: 'DE4101',
    mockId: 'mock-a',
    phase: 'writing',
    remainingMs: 40000,
    contentVersion: 'sample-content',
    seed: 17,
    responses: { first: attempt.responses },
    updatedAt: at,
  });
  await repo.notes.save(note);
  await repo.drafts.save({
    caseId: 'workshop',
    artefactId: 'summary',
    text: 'Fit a new guard.',
    updatedAt: at,
  });
  await repo.meta.setContentVersionSeen('sample-content', new Date(at));
}

function v2Snapshot(tables: BackupTables) {
  const { watchLater, mistakes, ...versioned } = tables;
  expect(mistakes).toHaveLength(0);
  expect(watchLater).toHaveLength(0);
  return {
    ...versioned,
    meta: tables.meta.map((row) =>
      row.key === 'schemaVersion' ? { ...row, value: 2 } : row,
    ),
  };
}

function legacySnapshot(tables: BackupTables) {
  function withoutUid<Row extends { uid: string }>(
    original: Row,
  ): Omit<Row, 'uid'> {
    const row: Omit<Row, 'uid'> & { uid?: string } = { ...original };
    delete row.uid;
    return row;
  }
  const { attempts, evidence, reviewLog, checkpoints, exams, notes, drafts } =
    tables;
  return {
    ...v2Snapshot(tables),
    attempts: attempts.map(withoutUid),
    evidence: evidence.map(({ attemptUid, ...row }) => ({
      ...withoutUid(row),
      attemptId: attempts.find(({ uid }) => uid === attemptUid)?.id,
    })),
    reviewLog: reviewLog.map(withoutUid),
    checkpoints: checkpoints.map(withoutUid),
    exams: exams.map(withoutUid),
    notes: notes.map(withoutUid),
    drafts: drafts.map(withoutUid),
    meta: tables.meta.map((row) =>
      row.key === 'schemaVersion' ? { ...row, value: 1 } : row,
    ),
  };
}

async function backup() {
  return exportBackup('sample-content', db, new Date(at));
}

async function sign(payload: Record<string, unknown>) {
  return JSON.stringify({
    ...payload,
    sha256: await checksum(payload),
  });
}

test('registers the v5 tables, indexes and typed repository entry points', async () => {
  await seed();
  expect(db.verno).toBe(5);
  expect(await repo.meta.get('schemaVersion')).toMatchObject({ value: 5 });
  expect(db.evidence.schema.indexes.map(({ name }) => name)).toEqual([
    'uid',
    'skillId',
    'loId',
    'at',
  ]);
  expect(await repo.attempts.byTemplate(templateId, at, at)).toMatchObject([
    { ...attempt, id: 1 },
  ]);
  expect(await repo.attempts.byOutcome(loId)).toHaveLength(1);
  expect(await repo.attempts.bySkill(skillId)).toHaveLength(1);
  expect(await repo.evidence.bySkill(skillId)).toHaveLength(1);
  expect(await repo.evidence.byOutcome(loId)).toHaveLength(1);
  expect(await repo.reviewLog.byCard(cardId)).toHaveLength(1);
  expect(await repo.checkpoints.byModule('DE4101.m01')).toHaveLength(1);
  expect(await repo.exams.byPaper('DE4101')).toHaveLength(1);
  expect(await repo.notes.byLesson(lessonId)).toHaveLength(1);
  expect(await repo.notes.get(1)).toMatchObject(note);
  await repo.notes.remove(1);
  expect(await repo.notes.list()).toEqual([]);
});

test('upgrades an existing v1 database in place and identifies its v1 backup rows the same way', async () => {
  await seed();
  await backup();
  const original = legacySnapshot(await snapshot());
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const previous = new Dexie('pre-release-storage', options);
  previous.version(1).stores({
    profile: 'id',
    attempts: '++id,[templateId+at],loId,skillId',
    evidence: '++id,skillId,loId,at',
    cards: 'cardId',
    reviewLog: '++id,cardId',
    lessonProgress: 'lessonId',
    checkpoints: '++id,moduleId',
    exams: '++id,paper',
    notes: '++id,lessonId',
    drafts: '++id',
    meta: 'key',
  });
  await previous.transaction('rw', previous.tables, async () => {
    await Promise.all(
      Object.entries(original).map(([name, rows]) =>
        previous.table(name).bulkAdd(rows),
      ),
    );
  });
  previous.close();

  const upgraded = new StudyDatabase(previous.name, options);
  try {
    const legacyFile = await sign({
      format: backupFormat,
      version: 1,
      exportedAt: at,
      contentVersion: 'sample-content',
      tables: original,
    });
    const imported = (await readBackup(legacyFile)).tables;
    expect(await upgraded.attempts.toArray()).toStrictEqual(imported.attempts);
    expect(await upgraded.evidence.toArray()).toStrictEqual(imported.evidence);
    expect(await upgraded.notes.toArray()).toStrictEqual(imported.notes);
    expect(await upgraded.meta.get('schemaVersion')).toMatchObject({
      value: 5,
    });
    const preview = await prepareImport(legacyFile, upgraded);
    expect(preview.mergeCounts).toMatchObject({ added: 0, updated: 0 });
    await preview.apply('merge');
    expect(await upgraded.attempts.count()).toBe(1);
    expect(await upgraded.notes.count()).toBe(1);
  } finally {
    await upgraded.delete();
  }
});

test('export → wipe → preview → replace reproduces all tables, including Watch later', async () => {
  await seed();
  await repo.watchLater.save({
    id: 'DE0000/kinematic-graphs',
    videoId: 'ClCSbLcKDyE',
    title: 'Kinematic quantities',
    startSeconds: 5,
    updatedAt: at,
  });
  await repo.profile.updateStudySettings(
    { showRailContext: false },
    new Date(at),
  );
  const exam = (await db.exams.toArray())[0];
  if (!exam) throw new Error('Expected an exam.');
  await db.mistakes.add({
    id: 'exam-loss',
    examUid: exam.uid,
    questionId: 'q1',
    stepId: 'area',
    skillId,
    templateId,
    seed: 17,
    cause: 'method',
    marks: 0.5,
    at,
  });
  const file = await backup();
  expect(file.fileName).toBe('mechstudy-backup-2026-11-22.json');
  const original = await snapshot();
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
  const preview = await prepareImport(file.json, db);
  expect(preview).toMatchObject({
    version: 5,
    exportedAt: at,
    contentVersion: 'sample-content',
  });
  expect(preview.counts).toContainEqual({
    label: 'Notes and bookmarks',
    count: 1,
  });
  expect(preview.counts).toContainEqual({
    label: 'Watch later videos',
    count: 1,
  });
  expect(preview.counts).toContainEqual({
    label: 'Mock exam mistakes',
    count: 1,
  });
  expect(preview.counts).toHaveLength(13);
  expect((await snapshot()).notes).toEqual([]);
  await repo.notes.save({ ...note, text: 'Unsaved in the backup' });
  await preview.apply('replace');
  expect(await snapshot()).toStrictEqual(original);
  expect(await repo.notes.save(note)).toBeGreaterThan(1);
});

describe('backup file verification', () => {
  test.each([
    [
      'corrupted JSON',
      (json: string) => json.slice(0, -10),
      'This file couldn’t be read as a backup.',
    ],
    [
      'wrong product',
      (json: string) => json.replace(backupFormat, 'different-app'),
      'This file isn’t a MechStudy backup.',
    ],
    [
      'tampered data',
      (json: string) =>
        json.replace('Check the direction.', 'Check the metre.'),
      'This backup has changed or is damaged.',
    ],
    [
      'tampered header',
      (json: string) => json.replace('sample-content', 'different-content'),
      'This backup has changed or is damaged.',
    ],
    [
      'unsupported version',
      (json: string) => json.replace('"version": 5', '"version": 6'),
      'This backup version isn’t supported.',
    ],
    [
      'invalid field',
      (json: string) => json.replace('"bookmarked": true', '"bookmarked": 1'),
      'This backup has missing or invalid data.',
    ],
  ])('rejects %s and retains local data', async (_name, transform, message) => {
    await seed();
    const file = await backup();
    const before = await snapshot();
    await expect(prepareImport(transform(file.json), db)).rejects.toThrow(
      message,
    );
    expect(await snapshot()).toStrictEqual(before);
  });

  const invalidTables = {
    'duplicate local keys': (tables: BackupTables) => ({
      ...tables,
      notes: [...tables.notes, ...tables.notes],
    }),
    'duplicate stable identities': (tables: BackupTables) => ({
      ...tables,
      notes: [
        ...tables.notes,
        ...tables.notes.map((row) => ({ ...row, id: row.id + 1 })),
      ],
    }),
    'evidence with missing attempts': (tables: BackupTables) => ({
      ...tables,
      attempts: [],
    }),
  };

  test.each(Object.entries(invalidTables))(
    'rejects %s even if the checksum matches',
    async (_name, corrupt) => {
      await seed();
      const { tables } = await readBackup((await backup()).json);
      const signed = await sign({
        format: backupFormat,
        version: 5,
        exportedAt: at,
        contentVersion: 'sample-content',
        tables: corrupt(tables),
      });
      await expect(prepareImport(signed, db)).rejects.toThrow(
        'This backup has missing or invalid data.',
      );
    },
  );

  test.each([0, 1])(
    'checks the original v%i checksum and upgrades numeric-only identities repeatably',
    async (version) => {
      await seed();
      const all = await snapshot();
      const legacy = legacySnapshot(all);
      const { evidence, ...withoutEvidence } = legacy;
      const file = await sign({
        format: backupFormat,
        version,
        exportedAt: at,
        contentVersion: 'sample-content',
        tables:
          version === 0 ? withoutEvidence : { ...withoutEvidence, evidence },
      });
      await expect(
        prepareImport(file.replace('Check the direction.', 'Edited note'), db),
      ).rejects.toThrow('changed or is damaged');
      const preview = await prepareImport(file, db);
      expect(preview.version).toBe(version);
      expect(preview.upgraded).toBe(true);
      expect(preview.counts).toContainEqual({
        label: 'Evidence events',
        count: 2,
      });
      await preview.apply('replace');
      const restored = await snapshot();
      expect(legacySnapshot(restored)).toStrictEqual(legacy);
      expect(restored.attempts[0]?.uid).toMatch(/^legacy-/);
      expect(restored.evidence.map(({ attemptUid }) => attemptUid)).toEqual([
        restored.attempts[0]?.uid,
        restored.attempts[0]?.uid,
      ]);
      await (await prepareImport(file, db)).apply('merge');
      expect(await snapshot()).toStrictEqual(restored);
    },
  );

  test('uses canonical JSON regardless of whitespace and key order', async () => {
    expect(await checksum({ b: 2, a: { d: 4, c: 3 } })).toBe(
      await checksum({ a: { c: 3, d: 4 }, b: 2 }),
    );
    expect(await checksum('')).toBe(
      '12ae32cb1ec02d01eda3581b127c1fee3b0dc53572ed6baf239721a03d82e126',
    );
  });
});

test('merge uses the newest record by timestamp, keeps local ties and adds missing keys', async () => {
  const newerId = await repo.notes.save({ ...note, text: 'Incoming newer' });
  const olderId = await repo.notes.save({ ...note, text: 'Incoming older' });
  const tiedId = await repo.notes.save({ ...note, text: 'Incoming tie' });
  const removedId = await repo.notes.save({ ...note, text: 'Incoming only' });
  const attemptId = await repo.attempts.add(attempt);
  const file = await backup();
  await repo.notes.save({
    ...note,
    id: newerId,
    updatedAt: earlier,
    text: 'Local older',
  });
  await repo.notes.save({
    ...note,
    id: olderId,
    updatedAt: later,
    text: 'Local newer',
  });
  await repo.notes.save({ ...note, id: tiedId, text: 'Local tie' });
  await repo.notes.remove(removedId);
  await repo.notes.save({ ...note, text: 'Local only' });
  await db.attempts.update(attemptId, { at: earlier, masteryCredit: 0.75 });

  const merge = await prepareImport(file.json, db);
  expect(merge.mergeCounts).toEqual({
    added: 1,
    updated: 3,
    kept: 7,
    removedEvidence: 0,
  });
  await merge.apply('merge');
  expect((await repo.notes.list()).map(({ text }) => text)).toEqual([
    'Incoming newer',
    'Local newer',
    'Local tie',
    'Local only',
    'Incoming only',
  ]);
  expect(await repo.evidence.list()).toMatchObject([
    { masteryCredit: 0.75, at: earlier },
    { masteryCredit: 0.75, at: earlier },
  ]);
  const once = await snapshot();
  await merge.apply('merge');
  expect(await snapshot()).toStrictEqual(once);
});

test('merges independent device histories with colliding numeric IDs and is idempotent', async () => {
  await seed();
  const phone = new StudyDatabase('test-storage', {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  const remote = createRepositories(phone);
  try {
    expect(await remote.attempts.add({ ...attempt, seed: 7, at: later })).toBe(
      1,
    );
    expect(
      await remote.reviewLog.save({ cardId, log: { rating: 4 }, at: later }),
    ).toBe(1);
    expect(
      await remote.notes.save({
        ...note,
        text: 'Phone note',
        updatedAt: later,
      }),
    ).toBe(1);
    expect(
      await remote.drafts.save({
        caseId: 'workshop',
        artefactId: 'summary',
        text: 'Phone draft',
        updatedAt: later,
      }),
    ).toBe(1);
    expect(
      await remote.checkpoints.save({
        moduleId: 'DE4101.m01',
        percent: 95,
        passed: true,
        at: later,
      }),
    ).toBe(1);
    expect(
      await remote.exams.save({
        paper: 'DE4101',
        mockId: 'mock-a',
        phase: 'writing',
        remainingMs: 20000,
        contentVersion: 'sample-content',
        seed: 7,
        responses: {},
        updatedAt: later,
      }),
    ).toBe(1);
    const file = await exportBackup('sample-content', phone, new Date(later));
    const imported = (await readBackup(file.json)).tables;
    const local = await snapshot();
    const merge = await prepareImport(file.json, db);
    expect(await snapshot()).toStrictEqual(local);
    await merge.apply('merge');

    const combined = await snapshot();
    for (const table of [
      'attempts',
      'reviewLog',
      'checkpoints',
      'exams',
      'notes',
      'drafts',
    ] satisfies (keyof BackupTables)[]) {
      expect(combined[table]).toEqual([
        ...local[table],
        ...imported[table].map((row) => ({ ...row, id: 2 })),
      ]);
    }
    expect(combined.evidence).toEqual([
      ...local.evidence,
      ...imported.evidence.map((row) => ({ ...row, id: row.id + 2 })),
    ]);
    expect(await repo.evidence.rebuild()).toBe(4);
    expect(await snapshot()).toStrictEqual(combined);
    await merge.apply('merge');
    expect(await snapshot()).toStrictEqual(combined);
  } finally {
    await phone.delete();
  }
});

test('previews removal of stale derived evidence and keeps its attempt', async () => {
  const attemptId = await repo.attempts.add(attempt);
  const file = await exportBackup('sample-content', db, new Date(at));
  const evidence = await repo.evidence.list();
  const stale = evidence.find((event) => event.skillId !== skillId);
  if (!stale) throw new Error('Expected evidence for the additional skill.');
  await db.attempts.update(attemptId, { additionalSkills: [skillId] });

  const preview = await prepareImport(file.json, db);
  expect(preview.mergeCounts).toEqual({
    added: 0,
    updated: 0,
    kept: 5,
    removedEvidence: 1,
  });
  expect(await repo.evidence.list()).toStrictEqual(evidence);

  await preview.apply('merge');
  expect(await repo.attempts.get(attemptId)).toMatchObject({
    additionalSkills: [skillId],
  });
  expect(await repo.evidence.list()).toStrictEqual(
    evidence.filter(({ uid }) => uid !== stale.uid),
  );
});

test('preserves matching immutable events and a submitted exam when merging', async () => {
  await seed();
  const pending = await backup();
  await db.reviewLog.update(1, { at: earlier, log: { rating: 1 } });
  await db.checkpoints.update(1, { at: earlier, percent: 70 });
  await db.exams.update(1, {
    updatedAt: earlier,
    phase: 'submitted',
    results: { first: mark },
  });
  const submitted = await backup();
  await (await prepareImport(pending.json, db)).apply('merge');
  expect(await repo.reviewLog.get(1)).toMatchObject({
    at: earlier,
    log: { rating: 1 },
  });
  expect(await repo.checkpoints.get(1)).toMatchObject({
    at: earlier,
    percent: 70,
  });
  expect(await repo.exams.get(1)).toMatchObject({
    phase: 'submitted',
    results: { first: mark },
  });

  await (await prepareImport(pending.json, db)).apply('replace');
  await (await prepareImport(submitted.json, db)).apply('merge');
  expect(await repo.exams.get(1)).toMatchObject({
    phase: 'submitted',
    results: { first: mark },
  });
});

test.each(['merge', 'replace'] satisfies ('merge' | 'replace')[])(
  '%s rolls back all writes if one store fails',
  async (mode) => {
    await seed();
    const preview = await prepareImport((await backup()).json, db);
    await repo.notes.save({
      ...note,
      id: 1,
      updatedAt: earlier,
      text: 'Restore this local note on rollback',
    });
    await repo.drafts.remove(1);
    const before = await snapshot();
    db.drafts.hook('creating', () => {
      throw new Error('Simulated storage failure');
    });
    await expect(preview.apply(mode)).rejects.toThrow(
      'Simulated storage failure',
    );
    expect(await snapshot()).toStrictEqual(before);
  },
);

test('rebuild is repeatable and restores skill evidence using the saved mastery credit', async () => {
  const id = await repo.attempts.add(attempt);
  const saved = await repo.attempts.get(id);
  await db.evidence.clear();
  expect(await repo.evidence.rebuild()).toBe(2);
  const evidence = await repo.evidence.list();
  expect(evidence).toMatchObject([
    {
      attemptUid: saved?.uid,
      skillId,
      loId,
      scoreFraction: 0.5,
      masteryCredit: 0.4,
      timed: true,
      at,
    },
    {
      attemptUid: saved?.uid,
      skillId: 'DE4101.LO2.s01',
      loId: 'DE4101.LO2',
      scoreFraction: 0.5,
      masteryCredit: 0.4,
      timed: true,
      at,
    },
  ]);
  await repo.evidence.rebuild();
  expect(await repo.evidence.list()).toStrictEqual(evidence);
});

test('lesson updates merge independent fields and preserve stable records for backups', async () => {
  const db = new StudyDatabase('lesson-progress-test', {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  try {
    const { lesson, notes, drafts } = createRepositories(db);
    const opened = await lesson.updateProgress(lessonId);
    await Promise.all([
      lesson.updateProgress(lessonId, { complete: true }),
      lesson.updateProgress(lessonId, { scrollPosition: 240.5 }),
      lesson.updateProgress(lessonId, { checkResult: mark }),
    ]);
    const progress = await lesson.updateProgress(lessonId);
    expect(progress.opened).toBe(opened.opened);
    expect(progress.completed).toBeDefined();
    expect(progress.scrollPosition).toBe(240.5);
    expect(progress.checkResults).toEqual([mark]);

    await Promise.all([
      lesson.updateNote(lessonId, { text: 'Use SI units.' }),
      lesson.updateNote(lessonId, { bookmarked: true }),
    ]);
    expect(await notes.byLesson(lessonId)).toMatchObject([
      { text: 'Use SI units.', bookmarked: true },
    ]);
    const note = await lesson.getNote(lessonId);
    await lesson.updateNote(lessonId, { bookmarked: false });
    expect(await lesson.getNote(lessonId)).toMatchObject({
      uid: note?.uid,
      text: 'Use SI units.',
      bookmarked: false,
    });

    const draftId = 'lesson-problem-report';
    await Promise.all([
      lesson.saveDraft(lessonId, draftId, 'Check this'),
      lesson.saveDraft(lessonId, draftId, 'Check the units'),
    ]);
    expect(await drafts.list()).toHaveLength(1);
    expect(await lesson.getDraft(lessonId, draftId)).toMatchObject({
      caseId: lessonId,
      artefactId: draftId,
      text: 'Check the units',
    });
  } finally {
    await db.delete();
  }
});

test('commits practice draft, attempt and evidence together and rejects stale tabs', async () => {
  const version = attempt.contentVersion;
  const scope = 'DE4101.m01';
  const draft = {
    templateId,
    seed: 42,
    units: { force: 'N' },
    responses: [
      { stepId: 'force', raw: '50', usedHints: 1, revealed: false, ms: 1230 },
    ],
  };
  expect(await repo.practice.get(scope, version)).toEqual({
    text: undefined,
    draft: undefined,
  });
  const saved = await repo.practice.save(scope, version, undefined, draft);
  expect((await repo.practice.get(scope, version)).draft).toEqual(draft);
  const marked = { ...draft, result: mark };
  await expect(
    repo.practice.save(scope, version, saved, marked, {
      ...attempt,
      masteryCredit: 2,
    }),
  ).rejects.toThrow();
  expect(await repo.attempts.list()).toEqual([]);
  expect(await repo.evidence.list()).toEqual([]);
  const submission: typeof attempt = { ...attempt, context: 'practice' };
  const outcomes = await Promise.allSettled([
    repo.practice.save(scope, version, saved, marked, submission),
    repo.practice.save(scope, version, saved, marked, submission),
  ]);
  expect(outcomes.map(({ status }) => status).sort()).toEqual([
    'fulfilled',
    'rejected',
  ]);
  expect(await repo.attempts.list()).toHaveLength(1);
  expect(await repo.evidence.list()).toHaveLength(2);
  expect((await repo.practice.get(scope, version)).draft).toEqual(marked);
  expect(
    (await repo.practice.get(scope, 'new-catalogue')).draft,
  ).toBeUndefined();
  const backup = await snapshot();
  expect(backup.drafts.find(({ caseId }) => caseId === scope)?.text).toContain(
    '"result"',
  );
});

test('study settings patch the profile without replacing other settings or official results', async () => {
  await repo.profile.save({
    id: 'me',
    name: 'Learner',
    settings: { reviewCap: 20 },
    officialResults: { DE4102: { passed: true, percent: 75 } },
    updatedAt: at,
  });
  const now = new Date(at);
  await Promise.all([
    repo.profile.updateStudySettings({ paper: 'DE4101', passed: true }, now),
    repo.profile.updateStudySettings({ studyAhead: true }, now),
  ]);
  expect(await repo.profile.get('me')).toMatchObject({
    name: 'Learner',
    settings: { reviewCap: 20, studyAhead: true },
    officialResults: {
      DE4101: { passed: true },
      DE4102: { passed: true, percent: 75 },
    },
  });
  await repo.profile.updateStudySettings(
    { paper: 'DE4101', passed: false },
    now,
  );
  expect(await repo.profile.get('me')).toMatchObject({
    officialResults: { DE4101: { passed: false } },
  });
});

test('backup evidence rebuilding preserves ahead scope and skill-specific credit', async () => {
  await repo.attempts.add({
    ...attempt,
    ahead: true,
    aheadFrom: 'DE4101.m02',
    skillCredits: { 'DE4101.LO2.s01': 0.5 },
  });
  const saved = await repo.evidence.list();
  expect(saved).toMatchObject([
    {
      skillId,
      ahead: true,
      aheadFrom: 'DE4101.m02',
      masteryCredit: 0.4,
      unaidedCorrect: false,
    },
    {
      skillId: 'DE4101.LO2.s01',
      ahead: true,
      aheadFrom: 'DE4101.m02',
      masteryCredit: 0.5,
      unaidedCorrect: false,
    },
  ]);
  await repo.evidence.rebuild();
  expect(await repo.evidence.list()).toStrictEqual(saved);
});

test('upgrades a v2 backup and keeps local watch-later entries on merge', async () => {
  await seed();
  const original = await snapshot();
  const file = await sign({
    format: backupFormat,
    version: 2,
    exportedAt: at,
    contentVersion: 'sample-content',
    tables: v2Snapshot(original),
  });
  expect((await readBackup(file)).tables.watchLater).toEqual([]);
  expect((await readBackup(file)).tables.attempts).toEqual(original.attempts);
  const saved = {
    id: 'DE0000/kinematic-graphs',
    videoId: 'ClCSbLcKDyE',
    title: 'Kinematic quantities',
    updatedAt: at,
  };
  await repo.watchLater.save(saved);
  const preview = await prepareImport(file, db);
  await preview.apply('merge');
  expect(await repo.watchLater.list()).toEqual([saved]);
  await preview.apply('replace');
  expect(await repo.watchLater.list()).toEqual([]);
});

test('setup and profile edits preserve unrelated flags and recorded result details', async () => {
  await repo.profile.save({
    id: 'me',
    name: 'Learner',
    planStart: '2026-07-01',
    planEnd: '2029-12-31',
    settings: { studyAhead: true },
    officialResults: {
      DE4102: { passed: true, percent: 75, at: '2026-10-22' },
    },
    updatedAt: at,
  });
  const now = new Date(at);
  await repo.profile.skipOnboarding(now);
  const skipped = await repo.profile.get('me');
  expect(skipped?.name).toBe('Learner');
  expect(skipped?.planStart).toBe('2026-07-01');
  expect(skipped?.settings.onboardingComplete).toBe(true);
  const plan = {
    name: 'Shannon',
    reviewCap: 0,
  };
  await Promise.all([
    repo.profile.saveStudyProfile(
      plan,
      new Map([
        ['DE4102', false],
        ['DE5306', true],
        ['DE4101', false],
      ]),
      now,
    ),
    repo.profile.updateStudySettings({ showRailContext: false }, now),
  ]);
  expect(await repo.profile.get('me')).toEqual({
    id: 'me',
    name: plan.name,
    planStart: '2026-07-01',
    planEnd: '2029-12-31',
    settings: {
      reviewCap: 0,
      studyAhead: true,
      showRailContext: false,
      onboardingComplete: true,
    },
    officialResults: {
      DE4102: { passed: false, percent: 75, at: '2026-10-22' },
      DE5306: { passed: true },
    },
    updatedAt: at,
  });
});

test('upgrades a checksummed v3 backup with an empty mistake log', async () => {
  await seed();
  const { mistakes, ...tables } = (await readBackup((await backup()).json))
    .tables;
  expect(mistakes).toEqual([]);
  const file = await sign({
    format: backupFormat,
    version: 3,
    exportedAt: at,
    contentVersion: 'sample-content',
    tables: {
      ...tables,
      meta: tables.meta.map((row) =>
        row.key === 'schemaVersion' ? { ...row, value: 3 } : row,
      ),
    },
  });
  const old = await readBackup(file);
  expect(old.tables.mistakes).toEqual([]);
  expect(old.tables.meta).toContainEqual(
    expect.objectContaining({ key: 'schemaVersion', value: 5 }),
  );
});

test.each(['database upgrade', 'backup merge', 'backup replace'] as const)(
  'preserves theory records and removes retired-subject data during %s',
  async (entry) => {
    await seed();
    await repo.lesson.updateProgress(lessonId, { complete: true });
    const kept = await snapshot();
    const attemptUid = 'f6861d2d-71ee-4609-b817-8ce3762a9a2c';
    const oldTemplate = 'DE4103.m01.t.source';
    const oldSkill = 'DE4103.LO1.s01';
    const oldLesson = 'DE4103.m01.l01';
    const oldCard = 'DE4103.m01.c.source';
    const oldDraft = {
      caseId: 'studio:DE4103:practice-case',
      artefactId: 'summary',
      text: 'Fictional draft',
    };
    const uid = () => crypto.randomUUID();
    const data = {
      ...kept,
      profile: kept.profile.map((row) => ({
        ...row,
        officialResults: { ...row.officialResults, DE6101d: { passed: true } },
        paperCompletion: {
          DE4103: { studioComplete: true },
          DE4101: { labComplete: true },
        },
      })),
      attempts: [
        ...kept.attempts,
        {
          ...attempt,
          id: 2,
          uid: attemptUid,
          templateId: oldTemplate,
          loId: 'DE4103.LO1',
          skillId: oldSkill,
          additionalSkills: [],
        },
      ],
      evidence: [
        ...kept.evidence,
        ...kept.evidence.slice(0, 1).map((row) => ({
          ...row,
          id: 3,
          uid: `${attemptUid}:${oldSkill}`,
          attemptUid: attemptUid,
          templateId: oldTemplate,
          skillId: oldSkill,
          loId: 'DE4103.LO1',
        })),
      ],
      cards: [
        ...kept.cards,
        ...kept.cards.map((row) => ({ ...row, cardId: oldCard })),
      ],
      reviewLog: [
        ...kept.reviewLog,
        ...kept.reviewLog.map((row) => ({
          ...row,
          id: 2,
          uid: uid(),
          cardId: oldCard,
        })),
      ],
      lessonProgress: [
        ...kept.lessonProgress,
        ...kept.lessonProgress.map((row) => ({ ...row, lessonId: oldLesson })),
      ],
      checkpoints: [
        ...kept.checkpoints,
        ...kept.checkpoints.map((row) => ({
          ...row,
          id: 2,
          uid: uid(),
          moduleId: 'DE4103.m01',
        })),
      ],
      exams: [
        ...kept.exams,
        ...kept.exams.map((row) => ({
          ...row,
          id: 2,
          uid: uid(),
          paper: 'DE6102d',
        })),
      ],
      notes: [
        ...kept.notes,
        { ...note, id: 2, uid: uid(), lessonId: oldLesson },
      ],
      drafts: [
        ...kept.drafts,
        ...[
          oldDraft,
          { ...oldDraft, caseId: 'studio:DE4103:rehearsal' },
          { ...oldDraft, caseId: `${oldLesson}:${oldTemplate}` },
          {
            caseId: 'weak-spots',
            artefactId: 'practice:old-version',
            text: JSON.stringify({ templateId: oldTemplate }),
          },
          {
            caseId: 'weak-spots',
            artefactId: 'practice:kept-version',
            text: JSON.stringify({ templateId }),
          },
          {
            caseId: 'weak-spots',
            artefactId: 'practice:damaged-version',
            text: 'not JSON',
          },
        ].map((row, i) => ({ ...row, id: i + 2, uid: uid(), updatedAt: at })),
      ],
      watchLater: ['DE4101', 'DE4301'].map((code) => ({
        id: `${code}/video`,
        videoId: 'abc123DEF45',
        title: 'Video',
        updatedAt: at,
      })),
      mistakes: [templateId, oldTemplate].map((template, i) => ({
        id: `mistake-${String(i)}`,
        examUid: uid(),
        questionId: 'q1',
        stepId: 's1',
        cause: 'method',
        marks: 1,
        skillId: i ? oldSkill : skillId,
        templateId: template,
        seed: 2,
        at,
      })),
      meta: kept.meta.map((row) =>
        row.key === 'schemaVersion' ? { ...row, value: 4 } : row,
      ),
    };
    const expected = {
      ...kept,
      profile: kept.profile.map((row) => ({
        ...row,
        paperCompletion: { DE4101: { labComplete: true } },
      })),
      drafts: [...kept.drafts, ...data.drafts.slice(-2)],
      watchLater: data.watchLater.slice(0, 1),
      mistakes: data.mistakes.slice(0, 1),
    };
    const options = { indexedDB: new IDBFactory(), IDBKeyRange };
    const restored = new StudyDatabase('retired-subject-data', options);
    try {
      if (entry === 'database upgrade') {
        const old = new Dexie(restored.name, options);
        const stores = Object.fromEntries(
          db.tables.map(({ name, schema }) => [
            name,
            [schema.primKey, ...schema.indexes].map(({ src }) => src).join(','),
          ]),
        );
        old.version(4).stores(stores);
        try {
          await old.transaction('rw', old.tables, async () => {
            await Promise.all(
              Object.entries(data).map(([name, rows]) =>
                old.table(name).bulkPut(rows),
              ),
            );
          });
        } finally {
          old.close();
        }
      } else {
        const file = await sign({
          format: backupFormat,
          version: 4,
          exportedAt: at,
          contentVersion: 'sample-content',
          tables: data,
        });
        const preview = await prepareImport(file, restored);
        expect(preview.upgraded).toBe(true);
        const { meta, ...filtered } = (await readBackup(file)).tables;
        expect(meta).toContainEqual(
          expect.objectContaining({ key: 'schemaVersion', value: 5 }),
        );
        const { meta: expectedMeta, ...study } = expected;
        expect(expectedMeta).toContainEqual(
          expect.objectContaining({ key: 'schemaVersion', value: 5 }),
        );
        expect(filtered).toEqual(study);
        await preview.apply(entry === 'backup merge' ? 'merge' : 'replace');
      }
      const tables = backupTables.parse(
        Object.fromEntries(
          await Promise.all(
            restored.tables.map(async (table): Promise<[string, unknown]> => [
              table.name,
              await table.toArray(),
            ]),
          ),
        ),
      );
      expect(tables.meta).toContainEqual(
        expect.objectContaining({ key: 'schemaVersion', value: 5 }),
      );
      for (const key of Object.keys(backupTables.shape)) {
        if (key === 'meta' || (entry === 'backup merge' && key === 'drafts'))
          continue;
        expect(Reflect.get(tables, key), key).toEqual(
          Reflect.get(expected, key),
        );
      }
      if (entry === 'backup merge') {
        expect(
          tables.drafts.map(({ uid: identity, text }) => ({
            uid: identity,
            text,
          })),
        ).toEqual(
          expected.drafts.map(({ uid: identity, text }) => ({
            uid: identity,
            text,
          })),
        );
      }
      expect(await restored.drafts.count()).toBe(expected.drafts.length);
    } finally {
      await restored.delete();
    }
  },
);
