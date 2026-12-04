import type { BackupTables } from './schema';

const retiredSubject =
  /^(?:DE3301|DE4103|DE4301|DE6310|DE6101d|DE6102d)(?:[.:/]|$)/u;

function retiredDraft({
  caseId,
  artefactId,
  text,
}: BackupTables['drafts'][number]) {
  if (retiredSubject.test(caseId) || caseId.startsWith('studio:')) return true;
  // Weak-spots practice has a shared scope. Its persisted template identifies the subject.
  if (!caseId.startsWith('weak-spots') || !artefactId.startsWith('practice:'))
    return false;
  try {
    const data: unknown = JSON.parse(text);
    return (
      !!data &&
      typeof data === 'object' &&
      'templateId' in data &&
      typeof data.templateId === 'string' &&
      retiredSubject.test(data.templateId)
    );
  } catch {
    return false;
  }
}

type StudyRows = Omit<BackupTables, 'meta'>;

function retained<Row>(rows: Row[], id: (row: Row) => string) {
  return rows.filter((row) => !retiredSubject.test(id(row)));
}

/** Remove retired subject records while preserving surviving rows and their identities. */
export function retainTheoryRecords<T extends StudyRows>(tables: T): T {
  const attempts = retained(tables.attempts, ({ templateId }) => templateId);
  const retiredAttempts = new Set(
    tables.attempts
      .filter(({ templateId }) => retiredSubject.test(templateId))
      .map(({ uid }) => uid),
  );
  const profile = tables.profile.map((row) => ({
    ...row,
    officialResults: Object.fromEntries(
      Object.entries(row.officialResults).filter(
        ([id]) => !retiredSubject.test(id),
      ),
    ),
    ...(row.paperCompletion && {
      paperCompletion: Object.fromEntries(
        Object.entries(row.paperCompletion).filter(
          ([id]) => !retiredSubject.test(id),
        ),
      ),
    }),
  }));
  return {
    ...tables,
    profile,
    attempts,
    evidence: retained(tables.evidence, ({ templateId }) => templateId).filter(
      ({ attemptUid }) => !retiredAttempts.has(attemptUid),
    ),
    cards: retained(tables.cards, ({ cardId }) => cardId),
    reviewLog: retained(tables.reviewLog, ({ cardId }) => cardId),
    lessonProgress: retained(tables.lessonProgress, ({ lessonId }) => lessonId),
    checkpoints: retained(tables.checkpoints, ({ moduleId }) => moduleId),
    exams: retained(tables.exams, ({ paper }) => paper),
    notes: retained(tables.notes, ({ lessonId }) => lessonId),
    drafts: tables.drafts.filter((row) => !retiredDraft(row)),
    watchLater: retained(tables.watchLater, ({ id }) => id),
    mistakes: retained(tables.mistakes, ({ templateId }) => templateId),
  };
}
