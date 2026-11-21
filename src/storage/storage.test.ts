// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { backupFormat, checksum, readBackup } from './backup-format';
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

const attempt: Omit<BackupTables['attempts'][number], 'id'> = {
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

async function backup() {
  return exportBackup('sample-content', db, new Date(at));
}

async function sign(payload: Record<string, unknown>) {
  return JSON.stringify({
    ...payload,
    sha256: await checksum(payload),
  });
}

test('registers the v1 tables, indexes and typed repository entry points', async () => {
  await seed();
  expect(db.verno).toBe(1);
  expect(await repo.meta.get('schemaVersion')).toMatchObject({ value: 1 });
  expect(db.evidence.schema.indexes.map(({ name }) => name)).toEqual([
    'skillId',
    'loId',
    'at',
  ]);
  expect(await repo.attempts.byTemplate(templateId, at, at)).toEqual([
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

test('export → wipe → preview → replace reproduces all eleven tables exactly', async () => {
  await seed();
  const file = await backup();
  expect(file.fileName).toBe('diploma-mech-backup-2026-11-22.json');
  const original = await snapshot();
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
  const preview = await prepareImport(file.json, db);
  expect(preview).toMatchObject({
    version: 1,
    exportedAt: at,
    contentVersion: 'sample-content',
  });
  expect(preview.counts).toContainEqual({
    label: 'Notes and bookmarks',
    count: 1,
  });
  expect(preview.counts).toHaveLength(11);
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
      'This file isn’t a Diploma Mech backup.',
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
      (json: string) => json.replace('"version": 1', '"version": 3'),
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

  test('rejects duplicate IDs even if the checksum matches', async () => {
    await seed();
    const { tables } = await readBackup((await backup()).json);
    const signed = await sign({
      format: backupFormat,
      version: 1,
      exportedAt: at,
      contentVersion: 'sample-content',
      tables: { ...tables, notes: [...tables.notes, ...tables.notes] },
    });
    await expect(prepareImport(signed, db)).rejects.toThrow(
      'This backup has missing or invalid data.',
    );
  });

  test('checks the original v0 checksum and rebuilds omitted evidence before import', async () => {
    await seed();
    const all = await snapshot();
    const { evidence, ...tables } = all;
    const legacy = await sign({
      format: backupFormat,
      version: 0,
      exportedAt: at,
      contentVersion: 'sample-content',
      tables,
    });
    await expect(
      prepareImport(legacy.replace('Check the direction.', 'Edited note'), db),
    ).rejects.toThrow('changed or is damaged');
    await db.attempts.clear();
    const preview = await prepareImport(legacy, db);
    expect(preview.version).toBe(0);
    expect(preview.counts).toContainEqual({
      label: 'Evidence events',
      count: 2,
    });
    await preview.apply('replace');
    expect(await repo.evidence.list()).toStrictEqual(evidence);
    expect(await snapshot()).toStrictEqual(all);
  });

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
  await repo.notes.save({ ...note, id: 1, text: 'Incoming newer' });
  await repo.notes.save({ ...note, id: 2, text: 'Incoming older' });
  await repo.notes.save({ ...note, id: 3, text: 'Incoming tie' });
  await repo.notes.save({ ...note, id: 4, text: 'Incoming only' });
  await repo.attempts.add(attempt);
  const file = await backup();
  await repo.notes.save({
    ...note,
    id: 1,
    updatedAt: earlier,
    text: 'Local older',
  });
  await repo.notes.save({
    ...note,
    id: 2,
    updatedAt: later,
    text: 'Local newer',
  });
  await repo.notes.save({ ...note, id: 3, text: 'Local tie' });
  await repo.notes.remove(4);
  await repo.notes.save({ ...note, id: 5, text: 'Local only' });
  await db.attempts.put({ ...attempt, id: 1, at: later, masteryCredit: 0.75 });

  const merge = await prepareImport(file.json, db);
  await merge.apply('merge');
  expect((await repo.notes.list()).map(({ text }) => text)).toEqual([
    'Incoming newer',
    'Local newer',
    'Local tie',
    'Incoming only',
    'Local only',
  ]);
  expect(await repo.evidence.list()).toMatchObject([
    { masteryCredit: 0.75, at: later },
    { masteryCredit: 0.75, at: later },
  ]);
  const once = await snapshot();
  await merge.apply('merge');
  expect(await snapshot()).toStrictEqual(once);
});

test('replace rolls back all writes if one store fails', async () => {
  await seed();
  const preview = await prepareImport((await backup()).json, db);
  await repo.notes.save({ ...note, text: 'Keep this local note' });
  const before = await snapshot();
  db.drafts.hook('creating', () => {
    throw new Error('Simulated storage failure');
  });
  await expect(preview.apply('replace')).rejects.toThrow(
    'Simulated storage failure',
  );
  expect(await snapshot()).toStrictEqual(before);
});

test('rebuild is repeatable and restores skill evidence using the saved mastery credit', async () => {
  await repo.attempts.add(attempt);
  await db.evidence.clear();
  expect(await repo.evidence.rebuild()).toBe(2);
  const evidence = await repo.evidence.list();
  expect(evidence).toMatchObject([
    {
      attemptId: 1,
      skillId,
      loId,
      scoreFraction: 0.5,
      masteryCredit: 0.4,
      timed: true,
      at,
    },
    {
      attemptId: 1,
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
