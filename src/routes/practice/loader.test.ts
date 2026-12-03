import 'fake-indexeddb/auto';

import { afterEach, expect, test } from 'vitest';

import { loader } from './loader';
import { studyDatabase } from '../../storage/db';
import { studyRepositories } from '../../storage/repositories';

import type { BackupTables } from '../../storage/schema';

const paper = 'DE0000';
const skill = 'DE0000.LO1.s01';
const sourceTemplate = 'DE0000.m01.t.sensor-table';
const at = '2026-11-27T00:00:00.000Z';

function loadPractice(scope = paper, query = '') {
  const url = new URL(`https://example.test/practice/${scope}${query}`);
  return loader({
    params: { scope },
    url,
    pattern: '/practice/:scope',
    request: new Request(url),
    context: {},
  });
}

afterEach(async () => {
  await studyDatabase.delete();
});

test('adds one fresh repeat for an eligible skill and preserves the ordinary queue and saved repeat', async () => {
  const ordinary = await loadPractice();
  const event = {
    id: 'newest-mistake',
    examUid: '123e4567-e89b-42d3-a456-426614174000',
    questionId: 'q1',
    stepId: 'outward',
    at,
    cause: 'method',
    marks: 0.5,
    skillId: skill,
    templateId: sourceTemplate,
    seed: 80,
  } satisfies BackupTables['mistakes'][number];
  await studyDatabase.mistakes.bulkAdd([
    event,
    { ...event, id: 'previous-mistake', at: '2026-11-26T00:00:00.000Z' },
    { ...event, id: 'other-skill', skillId: 'DE0000.LO1.s99' },
  ]);

  const queued = await loadPractice();
  expect(queued.queue.slice(1)).toEqual(ordinary.queue);
  expect(queued.initial).toMatchObject({
    template: { id: sourceTemplate, skills: [skill] },
    fixIt: { id: event.id, seed: 81 },
  });
  expect(queued.initialSeed).toBe(81);
  expect(queued.presentation?.table?.caption).toBe('Trolley motion log');

  const lesson = await loadPractice('DE0000.m01.l02');
  expect(lesson.initial).toMatchObject({
    template: { id: 'DE0000.m01.t.acceleration-notation', skills: [skill] },
    fixIt: { id: event.id, seed: 81 },
  });
  const quick = await loadPractice('DE0000.m01', '?mode=quick');
  expect(quick.queue.length).toBeGreaterThan(0);
  expect(quick.queue.every(({ fixIt }) => fixIt === undefined)).toBe(true);

  await studyRepositories.practice.save(
    paper,
    queued.contentVersion,
    undefined,
    {
      templateId: sourceTemplate,
      fixIt: event.id,
      seed: 105,
      units: {},
      responses: [
        {
          stepId: 'outward',
          raw: 'positive',
          usedHints: 0,
          revealed: false,
          ms: 0,
        },
      ],
    },
  );
  const resumed = await loadPractice();
  expect(resumed.resumed).toBe(true);
  expect(resumed.initialSeed).toBe(105);
  expect(resumed.saved.draft?.responses[0]?.raw).toBe('positive');
});
