import { backupVersion, readBackup } from './backup-format';
import { requestPersistence } from './browser-storage';
import { canonicalJson } from './checksum';
import { evidenceFromAttempt } from './evidence';
import { studyDatabase } from './repositories';

import type { StudyDatabase } from './db';
import type { BackupTables, Evidence } from './schema';

export type ImportMode = 'merge' | 'replace';
type Operation = ImportMode | 'preview';
type MergeCounts = {
  added: number;
  updated: number;
  kept: number;
  removedEvidence: number;
};

function planMerge<Incoming, Local extends Incoming>(
  incoming: readonly Incoming[],
  local: readonly Local[],
  keyOf: (row: Incoming) => string,
  changes: (incoming: Incoming, local: Local) => boolean,
) {
  const remaining = new Map(local.map((row) => [keyOf(row), row]));
  const added: Incoming[] = [];
  const updated: [Incoming, Local][] = [];
  const kept: Local[] = [];
  for (const row of incoming) {
    const key = keyOf(row);
    const existing = remaining.get(key);
    remaining.delete(key);
    if (!existing) added.push(row);
    else if (changes(row, existing)) updated.push([row, existing]);
    else kept.push(existing);
  }
  return { added, updated, kept, localOnly: [...remaining.values()] };
}

function newer(incoming: { updatedAt: string }, local: { updatedAt: string }) {
  return Date.parse(incoming.updatedAt) > Date.parse(local.updatedAt);
}

type Exam = BackupTables['exams'][number];
type Mistake = BackupTables['mistakes'][number];

function examChanges(incoming: Exam, local: Exam) {
  if (local.phase === 'submitted') return false;
  if (incoming.phase === 'submitted') return true;
  if (
    local.session?.lockedAt !== undefined ||
    incoming.session?.lockedAt !== undefined
  ) {
    const localLocked = local.session?.lockedAt !== undefined;
    const incomingLocked = incoming.session?.lockedAt !== undefined;
    if (localLocked !== incomingLocked) return incomingLocked;
  }
  return newer(incoming, local);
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
    exams: 'Timed assessments',
    notes: 'Notes and bookmarks',
    drafts: 'Writing drafts',
    meta: 'App records',
    watchLater: 'Watch later videos',
    mistakes: 'Mock exam mistakes',
  } satisfies Record<keyof BackupTables, string>;

type Identified = { id: number; uid: string };
type EvidenceEvent = Omit<Evidence, 'id'>;

interface ImportTable<Row, Insert> {
  toArray(): PromiseLike<Row[]>;
  clear(): PromiseLike<void>;
  bulkAdd(rows: (Row | Insert)[]): PromiseLike<unknown>;
  bulkPut(rows: (Row | Insert)[]): PromiseLike<unknown>;
}

function withoutId<Row extends Identified>(original: Row): Omit<Row, 'id'> {
  const row: Omit<Row, 'id'> & { id?: number } = { ...original };
  delete row.id;
  return row;
}

function processBackup(
  db: StudyDatabase,
  tables: BackupTables,
  operation: Operation,
) {
  const counts: MergeCounts = {
    added: 0,
    updated: 0,
    kept: 0,
    removedEvidence: 0,
  };
  return db.transaction(
    operation === 'preview' ? 'r' : 'rw',
    db.tables,
    async () => {
      async function process<Incoming, Row extends Incoming, Insert>(
        table: ImportTable<Row, Insert>,
        incoming: Row[],
        keyOf: (row: Incoming) => string,
        toInsert: (incoming: Incoming) => Row | Insert,
        toUpdate: (incoming: Incoming, local: Row) => Row | Insert,
        changes: (incoming: Incoming, local: Row) => boolean,
        projection?: {
          rows: Incoming[];
          remove: (missing: string[]) => PromiseLike<unknown>;
        },
      ) {
        if (operation === 'replace') {
          await table.clear();
          await table.bulkAdd(incoming);
          return incoming;
        }

        const plan = planMerge(
          projection?.rows ?? incoming,
          await table.toArray(),
          keyOf,
          changes,
        );
        counts.added += plan.added.length;
        counts.updated += plan.updated.length;
        counts.kept +=
          plan.kept.length + (projection ? 0 : plan.localOnly.length);
        if (projection) counts.removedEvidence += plan.localOnly.length;
        if (operation === 'merge') {
          if (projection && plan.localOnly.length > 0) {
            await projection.remove(plan.localOnly.map(keyOf));
          }
          await table.bulkAdd(plan.added.map(toInsert));
          await table.bulkPut(
            plan.updated.map(([row, local]) => toUpdate(row, local)),
          );
        }
        return [
          ...plan.kept,
          ...plan.localOnly,
          ...plan.added,
          ...plan.updated.map(([row]) => row),
        ];
      }

      function byKey<Row extends { updatedAt: string }>(
        table: ImportTable<NoInfer<Row>, NoInfer<Row>>,
        incoming: Row[],
        keyOf: (row: Row) => string,
      ) {
        return process<Row, Row, Row>(
          table,
          incoming,
          keyOf,
          (row) => row,
          (row) => row,
          newer,
        );
      }

      function byUid<Row extends Identified>(
        table: ImportTable<NoInfer<Row>, Omit<NoInfer<Row>, 'id'>>,
        incoming: Row[],
        changes: (
          incoming: NoInfer<Row>,
          local: NoInfer<Row>,
        ) => boolean = () => false,
      ) {
        return process<Row, Row, Omit<Row, 'id'>>(
          table,
          incoming,
          (row) => row.uid,
          withoutId,
          (row, local) => ({ ...row, id: local.id }),
          changes,
        );
      }

      const [attempts] = await Promise.all([
        byUid(db.attempts, tables.attempts),
        byKey(db.profile, tables.profile, (row) => row.id),
        byKey(db.cards, tables.cards, (row) => row.cardId),
        byUid(db.reviewLog, tables.reviewLog),
        byKey(db.lessonProgress, tables.lessonProgress, (row) => row.lessonId),
        byUid(db.checkpoints, tables.checkpoints),
        byUid(db.exams, tables.exams, examChanges),
        byUid(db.notes, tables.notes, newer),
        byUid(db.drafts, tables.drafts, newer),
        byKey(db.meta, tables.meta, (row) => row.key),
        byKey(db.watchLater, tables.watchLater, (row) => row.id),
        process<Mistake, Mistake, Mistake>(
          db.mistakes,
          tables.mistakes,
          (row) => row.id,
          (row) => row,
          (row) => row,
          () => false,
        ),
      ]);
      await process<EvidenceEvent, Evidence, EvidenceEvent>(
        db.evidence,
        tables.evidence,
        (row) => row.uid,
        (row) => row,
        (row, local) => ({ ...row, id: local.id }),
        (row, local) => canonicalJson(row) !== canonicalJson(withoutId(local)),
        operation === 'replace'
          ? undefined
          : {
              rows: attempts.flatMap(evidenceFromAttempt),
              remove: (missing) =>
                db.evidence.where('uid').anyOf(missing).delete(),
            },
      );
      return counts;
    },
  );
}

/** Check and preview a backup without writing. Apply uses the validated snapshot and current local records. */
export async function prepareImport(json: string, db = studyDatabase) {
  const { tables, ...details } = await readBackup(json);
  const counts = (
    Object.entries(tables) satisfies [string, readonly unknown[]][]
  ).map(([name, rows]) => ({
    label: countLabels[name] ?? name,
    count: rows.length,
  }));
  const mergeCounts = await processBackup(db, tables, 'preview');
  return {
    ...details,
    upgraded: details.version !== backupVersion,
    counts,
    mergeCounts,
    async apply(mode: ImportMode) {
      await processBackup(db, tables, mode);
      void requestPersistence();
    },
  };
}

export type ImportPreview = Awaited<ReturnType<typeof prepareImport>>;
