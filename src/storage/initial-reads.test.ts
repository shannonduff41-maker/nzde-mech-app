// @vitest-environment node
import 'fake-indexeddb/auto';

import { afterEach, expect, test } from 'vitest';

import { studyDatabaseName } from './database-info';
import { studyDatabase } from './db';
import {
  hasDashboardRecords,
  hasStoredAssessment,
  readLessonStart,
  readMasteryStart,
  readPracticeStart,
} from './initial-reads';
import { recordLessonOpened } from './open-lesson';
import { studyRepositories } from './repositories';

const lesson = 'DE0000.m01.l01';
const reportId = 'lesson-problem-report';
const version = 'initial-reads-test';

afterEach(async () => {
  await studyDatabase.delete();
});

test('cold reads leave a new browser without a database until its first write', async () => {
  expect(await hasDashboardRecords()).toBe(false);
  expect(await readPracticeStart(lesson, version, false)).toEqual({
    saved: { text: undefined, draft: undefined },
    hasEvidence: false,
    hasMistakes: false,
    showRailContext: true,
  });
  expect(await readPracticeStart('weak-spots', version, true)).toMatchObject({
    hasEvidence: false,
  });
  expect(await readLessonStart(lesson, reportId)).toMatchObject({
    opened: false,
    completed: false,
    scrollPosition: 0,
  });
  expect(await hasStoredAssessment('DE0000')).toBe(false);
  expect(await readMasteryStart()).toEqual({
    profile: undefined,
    progress: [],
    evidence: [],
    checkpoints: [],
    exams: [],
  });
  expect((await indexedDB.databases()).map(({ name }) => name)).not.toContain(
    studyDatabaseName,
  );
  await recordLessonOpened(lesson);
  expect(await hasDashboardRecords()).toBe(true);
  expect(await readLessonStart(lesson, reportId)).toMatchObject({
    opened: true,
    completed: false,
  });
});

test('cold reads see progress, notes and drafts written by the existing repositories', async () => {
  await studyDatabase.open();
  await studyRepositories.profile.updateStudySettings({
    showRailContext: false,
    studyAhead: true,
  });
  await studyRepositories.lesson.updateProgress(lesson, {
    complete: true,
    scrollPosition: 120,
  });
  await studyRepositories.lesson.updateNote(lesson, {
    text: 'Use a common datum.',
    bookmarked: true,
  });
  await studyRepositories.lesson.saveDraft(
    lesson,
    reportId,
    'Check the caption.',
  );
  await studyRepositories.practice.save(lesson, version, undefined, {
    templateId: 'DE0000.m01.t.speed-and-distance',
    seed: 19,
    units: {},
    responses: [],
  });
  expect(await readMasteryStart()).toMatchObject({
    profile: { settings: { studyAhead: true } },
    progress: [
      {
        lessonId: lesson,
        completed: (await studyRepositories.lesson.updateProgress(lesson))
          .completed,
      },
    ],
  });
  expect(await readLessonStart(lesson, reportId)).toMatchObject({
    opened: true,
    completed: true,
    scrollPosition: 120,
    note: { text: 'Use a common datum.', bookmarked: true },
    report: { text: 'Check the caption.' },
  });
  expect(await readPracticeStart(lesson, version, false)).toMatchObject({
    saved: { draft: { seed: 19 } },
    showRailContext: false,
  });
  expect(
    (await readPracticeStart(lesson, 'later-version', false)).saved.draft,
  ).toBeUndefined();
});
