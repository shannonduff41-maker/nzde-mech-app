import { createAssessmentStorage } from './assessment';
import { requestPersistence } from './browser-storage';
import { studyDatabase } from './db';
import { evidenceFromAttempt, rebuildEvidence } from './evidence';
import { createLessonStorage } from './lesson';
import { createPracticeStorage } from './practice';
import { parseRecord, StudyDraftConflict } from './record';
import {
  attemptInput,
  cardRow,
  checkpointRow,
  draftRow,
  examRow,
  lessonProgressRow,
  metaRow,
  noteRow,
  profileRow,
  watchLaterRow,
  reviewLogRow,
  rowId,
} from './schema';

import type { StudyDatabase } from './db';
import type { BackupTables } from './schema';
import type { Table } from 'dexie';
import type { z } from 'zod';

function readRepository<Row, Key, Insert>(table: Table<Row, Key, Insert>) {
  return {
    get: (key: Key) => table.get(key),
    list: () => table.toArray(),
  };
}

function writableRepository<Row, Key, Insert>(
  table: Table<Row, Key, Insert>,
  schema: z.ZodType<Insert>,
) {
  return {
    ...readRepository(table),
    async save(record: Insert) {
      const key = await table.put(parseRecord(schema, record));
      void requestPersistence();
      return key;
    },
    remove: (key: Key) => table.delete(key),
  };
}

function identifiedRepository<
  Row extends { id: number; uid: string },
  Stored extends { uid: string },
  Insert extends { id?: number | undefined },
>(
  table: Table<Row, number, Stored>,
  schema: z.ZodType<Insert>,
  materialise: (record: Omit<Insert, 'id'>, uid: string) => NoInfer<Stored>,
) {
  return {
    ...readRepository<Row, number, Stored>(table),
    async save(input: Insert) {
      const { id, ...record } = parseRecord(schema, input);
      const key = await table.db.transaction('rw', table, async () => {
        if (id === undefined)
          return table.add(materialise(record, crypto.randomUUID()));
        const existing = await table.get(id);
        if (!existing) throw new Error('The study record no longer exists.');
        await table.put({ ...materialise(record, existing.uid), id });
        return id;
      });
      void requestPersistence();
      return key;
    },
    remove: (key: number) => table.delete(key),
  };
}

const generatedId = { id: rowId.optional() };

/** Create typed repositories. Attempt and evidence writes share one transaction. */
export function createRepositories(db: StudyDatabase) {
  const lesson = createLessonStorage(db);
  async function addAttempt(input: z.infer<typeof attemptInput>) {
    const attempt = {
      ...parseRecord(attemptInput, input),
      uid: crypto.randomUUID(),
    };
    const id = await db.transaction(
      'rw',
      [db.attempts, db.evidence],
      async () => {
        const id = await db.attempts.add(attempt);
        await db.evidence.bulkAdd(evidenceFromAttempt(attempt));
        return id;
      },
    );
    void requestPersistence();
    return id;
  }
  type ProfileDraft = Omit<BackupTables['profile'][number], 'updatedAt'>;

  async function patchProfile(
    update: (draft: ProfileDraft) => ProfileDraft,
    now: Date,
  ) {
    const next = await db.transaction('rw', db.profile, async () => {
      const current = await db.profile.get('me');
      const draft = current ?? {
        id: 'me',
        name: '',
        settings: {},
        officialResults: {},
      };
      const profile = parseRecord(profileRow, {
        ...update(draft),
        updatedAt: now.toISOString(),
      });
      await db.profile.put(profile);
      return profile;
    });
    void requestPersistence();
    return next;
  }

  return {
    watchLater: writableRepository(db.watchLater, watchLaterRow),
    profile: {
      ...writableRepository(db.profile, profileRow),
      async updateStudySettings(
        change:
          | { studyAhead: boolean }
          | { showRailContext: boolean }
          | { paper: string; passed: boolean },
        now = new Date(),
      ) {
        return patchProfile(
          (draft) =>
            'paper' in change
              ? {
                  ...draft,
                  officialResults: {
                    ...draft.officialResults,
                    [change.paper]: {
                      ...draft.officialResults[change.paper],
                      passed: change.passed,
                    },
                  },
                }
              : { ...draft, settings: { ...draft.settings, ...change } },
          now,
        );
      },
      async savePlan(
        change: {
          name: string;
          planStart: string | undefined;
          planEnd: string | undefined;
          reviewCap: number;
        },
        officialPasses?: ReadonlyMap<string, boolean>,
        now = new Date(),
      ) {
        const { reviewCap, ...plan } = change;
        return patchProfile(
          (draft) => ({
            ...draft,
            ...plan,
            settings: {
              ...draft.settings,
              reviewCap,
              onboardingComplete: true,
            },
            officialResults: {
              ...draft.officialResults,
              ...Object.fromEntries(
                [...(officialPasses ?? [])].flatMap(([code, passed]) =>
                  passed || draft.officialResults[code]
                    ? [[code, { ...draft.officialResults[code], passed }]]
                    : [],
                ),
              ),
            },
          }),
          now,
        );
      },
      async skipOnboarding(now = new Date()) {
        return patchProfile(
          (draft) => ({
            ...draft,
            settings: { ...draft.settings, onboardingComplete: true },
          }),
          now,
        );
      },
    },
    attempts: {
      ...readRepository(db.attempts),
      byTemplate: (templateId: string, from: string, to: string) =>
        db.attempts
          .where('[templateId+at]')
          .between([templateId, from], [templateId, to], true, true)
          .toArray(),
      byOutcome: (loId: string) =>
        db.attempts.where('loId').equals(loId).toArray(),
      bySkill: (skillId: string) =>
        db.attempts.where('skillId').equals(skillId).toArray(),
      add: addAttempt,
    },
    evidence: {
      ...readRepository(db.evidence),
      bySkill: (skillId: string) =>
        db.evidence.where('skillId').equals(skillId).toArray(),
      byOutcome: (loId: string) =>
        db.evidence.where('loId').equals(loId).toArray(),
      async rebuild() {
        return db.transaction('rw', [db.attempts, db.evidence], async () => {
          return rebuildEvidence(db.evidence, await db.attempts.toArray());
        });
      },
    },
    cards: writableRepository(db.cards, cardRow),
    reviewLog: {
      ...identifiedRepository(
        db.reviewLog,
        reviewLogRow.omit({ uid: true }).extend(generatedId),
        (record, uid) => ({ ...record, uid }),
      ),
      byCard: (cardId: string) =>
        db.reviewLog.where('cardId').equals(cardId).toArray(),
    },
    lessonProgress: writableRepository(db.lessonProgress, lessonProgressRow),
    lesson: {
      ...lesson,
      async submitCheck(
        lessonId: string,
        draftId: string,
        previous: string,
        text: string,
        attempt: z.infer<typeof attemptInput>,
      ) {
        await db.transaction(
          'rw',
          [db.lessonProgress, db.drafts, db.attempts, db.evidence],
          async () => {
            const saved = await lesson.getDraft(lessonId, draftId);
            if (saved && saved.text !== previous)
              throw new StudyDraftConflict();
            await lesson.saveCheck(lessonId, draftId, text, attempt.mark);
            await addAttempt(attempt);
          },
        );
      },
    },
    practice: createPracticeStorage(db, lesson, addAttempt),
    assessment: createAssessmentStorage(db, addAttempt),
    checkpoints: {
      ...identifiedRepository(
        db.checkpoints,
        checkpointRow.omit({ uid: true }).extend(generatedId),
        (record, uid) => ({ ...record, uid }),
      ),
      byModule: (moduleId: string) =>
        db.checkpoints.where('moduleId').equals(moduleId).toArray(),
    },
    exams: {
      ...identifiedRepository(
        db.exams,
        examRow.omit({ uid: true }).extend(generatedId),
        (record, uid) => ({ ...record, uid }),
      ),
      byPaper: (paper: string) =>
        db.exams.where('paper').equals(paper).toArray(),
    },
    notes: {
      ...identifiedRepository(
        db.notes,
        noteRow.omit({ uid: true }).extend(generatedId),
        (record, uid) => ({ ...record, uid }),
      ),
      byLesson: (lessonId: string) =>
        db.notes.where('lessonId').equals(lessonId).toArray(),
    },
    drafts: identifiedRepository(
      db.drafts,
      draftRow.omit({ uid: true }).extend(generatedId),
      (record, uid) => ({ ...record, uid }),
    ),
    meta: {
      ...readRepository(db.meta),
      async setContentVersionSeen(value: string, now = new Date()) {
        await db.meta.put(
          metaRow.parse({
            key: 'contentVersion',
            value,
            updatedAt: now.toISOString(),
          }),
        );
      },
    },
  };
}

export { studyDatabase } from './db';
export const studyRepositories = createRepositories(studyDatabase);
