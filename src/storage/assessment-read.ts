import { studyDatabase } from './db';

import type { StudyDatabase } from './db';
import type { BackupTables } from './schema';

type Exam = BackupTables['exams'][number];
export type AssessmentDraft = Exam & { session: NonNullable<Exam['session']> };

/** Read the most recent relevant assessment, prioritising unfinished work. */
function latestAssessment(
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

/** Read a sitting without loading the marking and write repositories. */
export function readAssessment(
  paper: string,
  mockId: string,
  moduleId?: string,
  preferredVersion?: string,
  db: StudyDatabase = studyDatabase,
) {
  return db.exams
    .where('paper')
    .equals(paper)
    .toArray()
    .then((rows) => latestAssessment(rows, mockId, moduleId, preferredVersion));
}
