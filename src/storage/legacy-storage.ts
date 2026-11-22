import { checksum } from './checksum';
import { evidenceFromAttempt, evidenceUid } from './evidence';
import {
  backupTables,
  checkpointRow,
  draftRow,
  evidenceRow,
  examRow,
  legacyAttemptRow,
  legacyMetaRow,
  noteRow,
  reviewLogRow,
  rowId,
  tableRows,
} from './schema';

import type { BackupTables } from './schema';
import type { z } from 'zod';

export const legacyTables = backupTables.extend({
  attempts: tableRows(legacyAttemptRow, 'id'),
  evidence: tableRows(
    evidenceRow
      .omit({ attemptUid: true, uid: true })
      .extend({ attemptId: rowId }),
    'id',
  ),
  checkpoints: tableRows(checkpointRow.omit({ uid: true }), 'id'),
  reviewLog: tableRows(reviewLogRow.omit({ uid: true }), 'id'),
  exams: tableRows(examRow.omit({ uid: true }), 'id'),
  notes: tableRows(noteRow.omit({ uid: true }), 'id'),
  drafts: tableRows(draftRow.omit({ uid: true }), 'id'),
  meta: tableRows(legacyMetaRow, 'key'),
});

type LegacyTables = z.infer<typeof legacyTables>;

function identify<Row>(table: string, rows: readonly Row[]) {
  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      uid: `legacy-${await checksum([table, row])}`,
    })),
  );
}

/** Give pre-release numeric-only records repeatable identities across database upgrades and imports. */
export async function migrateLegacyTables({
  evidence,
  ...tables
}: Omit<LegacyTables, 'evidence'> & {
  evidence?: LegacyTables['evidence'];
}): Promise<BackupTables> {
  const [attempts, checkpoints, reviewLog, exams, notes, drafts] =
    await Promise.all([
      identify('attempts', tables.attempts),
      identify('checkpoints', tables.checkpoints),
      identify('reviewLog', tables.reviewLog),
      identify('exams', tables.exams),
      identify('notes', tables.notes),
      identify('drafts', tables.drafts),
    ]);
  const attemptUids = new Map(attempts.map(({ id, uid }) => [id, uid]));
  const migratedEvidence =
    evidence?.map(({ attemptId, ...event }) => {
      const attemptUid = attemptUids.get(attemptId) ?? '';
      return {
        ...event,
        attemptUid,
        uid: evidenceUid(attemptUid, event.skillId),
      };
    }) ??
    attempts
      .flatMap(evidenceFromAttempt)
      .map((row, index) => ({ ...row, id: index + 1 }));
  const meta = tables.meta.map<BackupTables['meta'][number]>((row) =>
    row.key === 'schemaVersion' ? { ...row, value: 2 } : row,
  );
  return {
    ...tables,
    attempts,
    evidence: migratedEvidence,
    checkpoints,
    reviewLog,
    exams,
    notes,
    drafts,
    meta,
  };
}
