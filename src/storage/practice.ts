import { requestPersistence } from './browser-storage';
import { practiceDraft } from './practice-schema';

import type { StudyDatabase } from './db';
import type { createLessonStorage } from './lesson';
import type { PracticeDraft } from './practice-schema';
import type { attemptInput } from './schema';
import type { z } from 'zod';

type AttemptInput = z.infer<typeof attemptInput>;

export class PracticeConflict extends Error {
  constructor() {
    super('This practice session changed in another tab.');
  }
}

/** Keep a resumable draft in backups and commit its result with the attempt and evidence. */
export function createPracticeStorage(
  db: StudyDatabase,
  drafts: ReturnType<typeof createLessonStorage>,
  addAttempt: (input: AttemptInput) => Promise<number>,
) {
  const key = (version: string) => `practice:${version}`;
  return {
    async get(scope: string, version: string) {
      const row = await drafts.getDraft(scope, key(version));
      return {
        text: row?.text,
        draft: row && practiceDraft.parse(JSON.parse(row.text)),
      };
    },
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
          if (current?.text !== previous) throw new PracticeConflict();
          if (attempt) await addAttempt(attempt);
          await drafts.saveDraft(scope, artefact, text);
        },
      );
      void requestPersistence();
      return text;
    },
  };
}
