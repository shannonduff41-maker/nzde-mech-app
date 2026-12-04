import { checksum } from './checksum';
import { evidenceFromAttempt, evidenceUid } from './evidence';
import { retainTheoryRecords } from './retired-subjects';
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
  v2MetaRow,
  v3MetaRow,
  v4MetaRow,
} from './schema';

import type { BackupTables } from './schema';
import type { z } from 'zod';

export const v4Tables = backupTables.extend({
  meta: tableRows(v4MetaRow, 'key'),
});
export const v3Tables = v4Tables.omit({ mistakes: true }).extend({
  meta: tableRows(v3MetaRow, 'key'),
});
export const v2Tables = v3Tables.omit({ watchLater: true }).extend({
  meta: tableRows(v2MetaRow, 'key'),
});
export const legacyTables = v2Tables.extend({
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
}): Promise<z.infer<typeof v4Tables>> {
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
  return migrateV2Tables({
    ...tables,
    attempts,
    evidence: migratedEvidence,
    checkpoints,
    reviewLog,
    exams,
    notes,
    drafts,
    meta: tables.meta.map((row) =>
      row.key === 'schemaVersion' ? { ...row, value: 2 } : row,
    ),
  });
}

/** Add the watch-later table when importing a pre-resource backup. */
export function migrateV2Tables(
  tables: z.infer<typeof v2Tables>,
): z.infer<typeof v4Tables> {
  return migrateV3Tables({
    ...tables,
    meta: tables.meta.map((row) =>
      row.key === 'schemaVersion' ? { ...row, value: 3 } : row,
    ),
    watchLater: [],
  });
}

export function migrateV3Tables(
  tables: z.infer<typeof v3Tables>,
): z.infer<typeof v4Tables> {
  return {
    ...tables,
    meta: tables.meta.map((row) =>
      row.key === 'schemaVersion' ? { ...row, value: 4 } : row,
    ),
    mistakes: [],
  };
}

/** Upgrade the verified backup while discarding data for retired subjects. */
export function migrateV4Tables(
  tables: z.infer<typeof v4Tables>,
): BackupTables {
  return {
    ...retainTheoryRecords(tables),
    meta: tables.meta.map((row) =>
      row.key === 'schemaVersion' ? { ...row, value: 5 } : row,
    ),
  };
}
