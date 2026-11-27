import { requestPersistence } from './browser-storage';
import { parseRecord, StudyDraftConflict } from './record';
import { checkpointRow, examRow } from './schema';

import type { StudyDatabase } from './db';
import type { attemptInput, BackupTables } from './schema';
import type { z } from 'zod';

type Exam = BackupTables['exams'][number];
type Attempt = z.infer<typeof attemptInput>;
export type AssessmentDraft = Exam & { session: NonNullable<Exam['session']> };
export type AssessmentStart = Omit<AssessmentDraft, 'id' | 'uid'>;
export type AssessmentCompletion = {
  attempts: Attempt[];
  checkpoint?: Omit<BackupTables['checkpoints'][number], 'id' | 'uid'>;
};

const newAssessment = examRow.omit({ id: true });
const newCheckpoint = checkpointRow.omit({ id: true });

/** Read the most recent relevant assessment, prioritising unfinished work. */
export function latestAssessment(
  rows: Exam[],
  mockId: string,
  moduleId?: string,
  preferredVersion?: string,
) {
  const relevant = rows
    .filter(
      (row): row is AssessmentDraft =>
        row.session !== undefined &&
        row.mockId === mockId &&
        row.session.moduleId === moduleId,
    )
    .sort((a, b) => b.session.startedAt - a.session.startedAt || b.id - a.id);
  const compatible = preferredVersion
    ? relevant.filter(
        ({ contentVersion }) => contentVersion === preferredVersion,
      )
    : relevant;
  return (
    compatible.find(({ phase }) => phase !== 'submitted') ??
    compatible[0] ??
    relevant[0]
  );
}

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
    return db.exams
      .where('paper')
      .equals(paper)
      .toArray()
      .then((rows) =>
        latestAssessment(rows, mockId, moduleId, preferredVersion),
      );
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
      [db.exams, db.checkpoints, db.attempts, db.evidence],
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
