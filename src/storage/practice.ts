import { requestPersistence } from './browser-storage';
import { lessonStorage } from './lesson';
import { practiceDraft } from './practice-schema';
import { StudyDraftConflict } from './record';

import type { StudyDatabase } from './db';
import type { createLessonStorage } from './lesson';
import type { PracticeDraft } from './practice-schema';
import type { attemptInput } from './schema';
import type { z } from 'zod';

type AttemptInput = z.infer<typeof attemptInput>;

const key = (version: string) => `practice:${version}`;

/** Read the saved practice draft without loading the attempt-write repositories. */
export async function readPracticeDraft(
  scope: string,
  version: string,
  drafts = lessonStorage,
) {
  const row = await drafts.getDraft(scope, key(version));
  return {
    text: row?.text,
    draft: row && practiceDraft.parse(JSON.parse(row.text)),
  };
}

/** Keep a resumable draft in backups and commit its result with the attempt and evidence. */
export function createPracticeStorage(
  db: StudyDatabase,
  drafts: ReturnType<typeof createLessonStorage>,
  addAttempt: (input: AttemptInput) => Promise<number>,
) {
  return {
    get: (scope: string, version: string) =>
      readPracticeDraft(scope, version, drafts),
    async save(
      scope: string,
      version: string,
      previous: string | undefined,
      draft: PracticeDraft,
      attempt?: AttemptInput,
    ) {
      const artefact = key(version);
      const text = JSON.stringify(practiceDraft.parse(draft));
      await db.transaction(
        'rw',
        [db.drafts, db.attempts, db.evidence],
        async () => {
          const current = await drafts.getDraft(scope, artefact);
          if (current?.text !== previous) throw new StudyDraftConflict();
          if (attempt) await addAttempt(attempt);
          await drafts.saveDraft(scope, artefact, text);
        },
      );
      void requestPersistence();
      return text;
    },
  };
}
