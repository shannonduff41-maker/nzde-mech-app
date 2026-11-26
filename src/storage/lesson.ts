import { requestPersistence } from './browser-storage';
import { studyDatabase } from './db';
import { draftRow, lessonProgressRow, noteRow } from './lesson-schema';
import { parseRecord } from './record';

import type { StudyDatabase } from './db';
import type { z } from 'zod';

type Progress = z.infer<typeof lessonProgressRow>;
type NotePatch = Partial<Pick<z.infer<typeof noteRow>, 'text' | 'bookmarked'>>;

export type ProgressPatch = {
  complete?: true;
  scrollPosition?: number;
  checkResult?: Progress['checkResults'][number];
};

/** Add lesson-specific transactional updates to the existing study tables. */
export function createLessonStorage(db: StudyDatabase) {
  const newestFirst = <T extends { updatedAt: string; id: number }>(
    rows: T[],
  ) =>
    rows.sort(
      (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id,
    )[0];
  const latestNote = (lessonId: string) =>
    db.notes.where('lessonId').equals(lessonId).toArray().then(newestFirst);
  const latestDraft = (lessonId: string, artefactId: string) =>
    db.drafts
      .filter((row) => row.caseId === lessonId && row.artefactId === artefactId)
      .toArray()
      .then(newestFirst);

  const repository = {
    async updateProgress(
      lessonId: string,
      patch: ProgressPatch = {},
    ): Promise<Progress> {
      const progress = await db.transaction(
        'rw',
        db.lessonProgress,
        async () => {
          const current = await db.lessonProgress.get(lessonId);
          if (current && Object.keys(patch).length === 0) return current;
          const now = new Date().toISOString();
          const next = parseRecord(lessonProgressRow, {
            lessonId,
            opened: current?.opened ?? now,
            completed: current?.completed ?? (patch.complete ? now : undefined),
            scrollPosition:
              patch.scrollPosition ?? current?.scrollPosition ?? 0,
            checkResults: [
              ...(current?.checkResults ?? []),
              ...(patch.checkResult ? [patch.checkResult] : []),
            ],
            updatedAt: now,
          });
          await db.lessonProgress.put(next);
          return next;
        },
      );
      void requestPersistence();
      return progress;
    },
    getNote: latestNote,
    async updateNote(lessonId: string, patch: NotePatch) {
      return db.transaction('rw', db.notes, async () => {
        const current = await latestNote(lessonId);
        const next = parseRecord(noteRow.omit({ id: true }), {
          lessonId,
          uid: current?.uid ?? crypto.randomUUID(),
          text: patch.text ?? current?.text ?? '',
          bookmarked: patch.bookmarked ?? current?.bookmarked ?? false,
          updatedAt: new Date().toISOString(),
        });
        await db.notes.put(current ? { ...next, id: current.id } : next);
      });
    },
    getDraft: latestDraft,
    async saveDraft(lessonId: string, artefactId: string, text: string) {
      return db.transaction('rw', db.drafts, async () => {
        const current = await latestDraft(lessonId, artefactId);
        const next = parseRecord(draftRow.omit({ id: true }), {
          caseId: lessonId,
          artefactId,
          text,
          uid: current?.uid ?? crypto.randomUUID(),
          updatedAt: new Date().toISOString(),
        });
        await db.drafts.put(current ? { ...next, id: current.id } : next);
      });
    },
    async saveCheck(
      lessonId: string,
      draftId: string,
      text: string,
      checkResult: Progress['checkResults'][number],
    ): Promise<void> {
      await db.transaction('rw', [db.lessonProgress, db.drafts], async () => {
        await repository.saveDraft(lessonId, draftId, text);
        await repository.updateProgress(lessonId, { checkResult });
      });
    },
  };
  return repository;
}

export const lessonStorage = createLessonStorage(studyDatabase);
