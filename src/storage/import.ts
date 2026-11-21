import { readBackup } from './backup-format';
import { requestPersistence } from './browser-storage';
import { rebuildEvidenceRows } from './evidence';
import { studyDatabase } from './repositories';

import type { StudyDatabase } from './db';
import type { BackupTables } from './schema';
import type { Table } from 'dexie';

export type ImportMode = 'merge' | 'replace';

type DatedRow = { updatedAt: string } | { at: string };
function rowTime(row: DatedRow) {
  return Date.parse('updatedAt' in row ? row.updatedAt : row.at);
}

async function writeRows<Row extends DatedRow, Key, Insert>(
  table: Table<Row, Key, Insert>,
  incoming: (Row & Insert)[],
  keyOf: (row: Row) => Key,
  mode: ImportMode,
) {
  if (mode === 'replace') {
    await table.clear();
    await table.bulkAdd(incoming);
    return;
  }
  const local = await table.bulkGet(incoming.map(keyOf));
  await table.bulkPut(
    incoming.filter((row, index) => {
      const existing = local[index];
      return !existing || rowTime(row) > rowTime(existing);
    }),
  );
}

function writeBackup(
  db: StudyDatabase,
  tables: BackupTables,
  mode: ImportMode,
) {
  return db.transaction('rw', db.tables, async () => {
    await Promise.all([
      writeRows(db.profile, tables.profile, (row) => row.id, mode),
      writeRows(db.attempts, tables.attempts, (row) => row.id, mode),
      writeRows(db.cards, tables.cards, (row) => row.cardId, mode),
      writeRows(db.reviewLog, tables.reviewLog, (row) => row.id, mode),
      writeRows(
        db.lessonProgress,
        tables.lessonProgress,
        (row) => row.lessonId,
        mode,
      ),
      writeRows(db.checkpoints, tables.checkpoints, (row) => row.id, mode),
      writeRows(db.exams, tables.exams, (row) => row.id, mode),
      writeRows(db.notes, tables.notes, (row) => row.id, mode),
      writeRows(db.drafts, tables.drafts, (row) => row.id, mode),
      writeRows(db.meta, tables.meta, (row) => row.key, mode),
    ]);
    const evidence =
      mode === 'merge'
        ? rebuildEvidenceRows(await db.attempts.toArray())
        : tables.evidence;
    await writeRows(db.evidence, evidence, (row) => row.id, 'replace');
  });
}

const countLabels: Record<keyof BackupTables, string> & Record<string, string> =
  {
    profile: 'Profile',
    attempts: 'Attempts',
    evidence: 'Evidence events',
    cards: 'Review cards',
    reviewLog: 'Review logs',
    lessonProgress: 'Lesson progress',
    checkpoints: 'Checkpoints',
    exams: 'Mock exams',
    notes: 'Notes and bookmarks',
    drafts: 'Writing drafts',
    meta: 'App records',
  };

/** Check a backup without writing. Applying it uses the validated snapshot and current local records. */
export async function prepareImport(json: string, db = studyDatabase) {
  const { tables, ...details } = await readBackup(json);
  const counts = Object.entries(tables).map(
    ([name, rows]: [string, readonly unknown[]]) => ({
      label: countLabels[name] ?? name,
      count: rows.length,
    }),
  );
  return {
    ...details,
    counts,
    async apply(mode: ImportMode) {
      await writeBackup(db, tables, mode);
      void requestPersistence();
    },
  };
}

export type ImportPreview = Awaited<ReturnType<typeof prepareImport>>;
