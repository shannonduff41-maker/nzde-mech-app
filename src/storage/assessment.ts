import { readAssessment } from './assessment-read';
import { requestPersistence } from './browser-storage';
import { parseRecord, StudyDraftConflict } from './record';
import { checkpointRow, examRow, mistakeRow } from './schema';

import type { AssessmentDraft } from './assessment-read';
import type { StudyDatabase } from './db';
import type { attemptInput, BackupTables } from './schema';
import type { z } from 'zod';

export type { AssessmentDraft } from './assessment-read';
type Attempt = z.infer<typeof attemptInput>;
export type AssessmentStart = Omit<AssessmentDraft, 'id' | 'uid'>;
export type AssessmentCompletion = {
  attempts: Attempt[];
  mistakes?: BackupTables['mistakes'];
  checkpoint?: Omit<BackupTables['checkpoints'][number], 'id' | 'uid'>;
};

const newAssessment = examRow.omit({ id: true });
const newCheckpoint = checkpointRow.omit({ id: true });

/** Use the row identity and revision to prevent stale tabs from replacing a session. */
export function assessmentRevision({ uid, session }: AssessmentDraft) {
  return `${uid}:${String(session.revision)}`;
}

/** Persist timed assessment changes and commit results with attempts and evidence. */
export function createAssessmentStorage(
  db: StudyDatabase,
  addAttempt: (attempt: Attempt) => Promise<number>,
) {
  function load(
    paper: string,
    mockId: string,
    moduleId?: string,
    preferredVersion?: string,
  ) {
    return readAssessment(paper, mockId, moduleId, preferredVersion, db);
  }
  async function save(
    previous: string | undefined,
    draft: AssessmentDraft,
    completion?: AssessmentCompletion,
  ) {
    if ((draft.phase === 'submitted') !== (completion !== undefined))
      throw new Error(
        'A submitted assessment requires its completion records.',
      );
    const revision = await db.transaction(
      'rw',
      [db.exams, db.checkpoints, db.attempts, db.evidence, db.mistakes],
      async () => {
        const row = await db.exams.get(draft.id);
        if (
          !row?.session ||
          row.phase === 'submitted' ||
          (row.phase === 'review' &&
            (draft.phase === 'reading' || draft.phase === 'writing')) ||
          assessmentRevision({ ...row, session: row.session }) !== previous
        )
          throw new StudyDraftConflict();

        const next = {
          ...draft,
          session: { ...draft.session, revision: row.session.revision + 1 },
        };
        await db.exams.put(parseRecord(examRow, next));
        if (completion?.checkpoint)
          await db.checkpoints.add(
            parseRecord(newCheckpoint, {
              ...completion.checkpoint,
              uid: crypto.randomUUID(),
            }),
          );
        if (completion?.mistakes?.length)
          await db.mistakes.bulkAdd(
            completion.mistakes.map((row) => parseRecord(mistakeRow, row)),
          );
        for (const attempt of completion?.attempts ?? [])
          await addAttempt(attempt);
        return assessmentRevision(next);
      },
    );
    void requestPersistence();
    return revision;
  }
  return {
    load,
    async start(draft: AssessmentStart): Promise<AssessmentDraft> {
      const saved = await db.transaction('rw', db.exams, async () => {
        const existing = await load(
          draft.paper,
          draft.mockId,
          draft.session.moduleId,
          draft.contentVersion,
        );
        if (
          existing?.contentVersion === draft.contentVersion &&
          existing.phase !== 'submitted'
        )
          throw new StudyDraftConflict();
        const record = { ...draft, uid: crypto.randomUUID() };
        const id = await db.exams.add(parseRecord(newAssessment, record));
        return { ...record, id };
      });
      void requestPersistence();
      return saved;
    },
    save,
  };
}
