import Dexie from 'dexie';

import { databaseVersion } from './database-info';
import { retainTheoryRecords } from './retired-subjects';

import type { BackupTables } from './schema';
import type { Transaction } from 'dexie';

export { databaseVersion } from './database-info';

const v1Stores = {
  profile: 'id',
  attempts: '++id,[templateId+at],loId,skillId',
  evidence: '++id,skillId,loId,at',
  cards: 'cardId',
  reviewLog: '++id,cardId',
  lessonProgress: 'lessonId',
  checkpoints: '++id,moduleId',
  exams: '++id,paper',
  notes: '++id,lessonId',
  drafts: '++id',
  meta: 'key',
} satisfies Record<
  Exclude<keyof BackupTables, 'watchLater' | 'mistakes'>,
  string
>;

const v2Stores = {
  ...v1Stores,
  attempts: '++id,&uid,[templateId+at],loId,skillId',
  evidence: '++id,&uid,skillId,loId,at',
  reviewLog: '++id,&uid,cardId',
  checkpoints: '++id,&uid,moduleId',
  exams: '++id,&uid,paper',
  notes: '++id,&uid,lessonId',
  drafts: '++id,&uid',
} satisfies Record<
  Exclude<keyof BackupTables, 'watchLater' | 'mistakes'>,
  string
>;

async function upgradeV1(transaction: Transaction) {
  const { legacyTables, migrateLegacyTables } = await Dexie.waitFor(
    import('./legacy-storage'),
  );
  const snapshot = await Promise.all(
    Object.keys(v1Stores).map(async (name): Promise<[string, unknown]> => [
      name,
      await transaction.table(name).toArray(),
    ]),
  );
  const old = legacyTables.parse(Object.fromEntries(snapshot));
  const upgraded = await Dexie.waitFor(migrateLegacyTables(old));
  await Promise.all(
    Object.entries(upgraded)
      .filter(
        ([name]) =>
          name !== 'meta' && name !== 'watchLater' && name !== 'mistakes',
      )
      .map(([name, rows]) => transaction.table(name).bulkPut(rows)),
  );
  await updateSchemaVersion(transaction, 2);
}

async function updateSchemaVersion(transaction: Transaction, version: number) {
  await transaction.table('meta').put({
    key: 'schemaVersion',
    value: version,
    updatedAt: new Date().toISOString(),
  });
}

const v4Stores = {
  ...v2Stores,
  watchLater: 'id',
  mistakes: 'id,skillId,at',
} satisfies Record<keyof BackupTables, string>;

async function upgradeV4(transaction: Transaction) {
  const read = <Name extends keyof BackupTables>(name: Name) =>
    transaction.table<BackupTables[Name][number]>(name).toArray();
  const [
    profile,
    attempts,
    evidence,
    cards,
    reviewLog,
    lessonProgress,
    checkpoints,
    exams,
    notes,
    drafts,
    watchLater,
    mistakes,
  ] = await Promise.all([
    read('profile'),
    read('attempts'),
    read('evidence'),
    read('cards'),
    read('reviewLog'),
    read('lessonProgress'),
    read('checkpoints'),
    read('exams'),
    read('notes'),
    read('drafts'),
    read('watchLater'),
    read('mistakes'),
  ]);
  const retained = retainTheoryRecords({
    profile,
    attempts,
    evidence,
    cards,
    reviewLog,
    lessonProgress,
    checkpoints,
    exams,
    notes,
    drafts,
    watchLater,
    mistakes,
  });
  function removeRows<Name extends keyof typeof retained>(
    name: Name,
    rows: (typeof retained)[Name],
    key: keyof (typeof retained)[Name][number],
  ) {
    const kept = new Set(
      retained[name].map((row: (typeof retained)[Name][number]) => row[key]),
    );
    return transaction
      .table(name)
      .bulkDelete(
        rows
          .filter((row: (typeof retained)[Name][number]) => !kept.has(row[key]))
          .map((row: (typeof retained)[Name][number]) => row[key]),
      );
  }
  await Promise.all([
    transaction.table('profile').bulkPut(retained.profile),
    removeRows('attempts', attempts, 'id'),
    removeRows('evidence', evidence, 'id'),
    removeRows('cards', cards, 'cardId'),
    removeRows('reviewLog', reviewLog, 'id'),
    removeRows('lessonProgress', lessonProgress, 'lessonId'),
    removeRows('checkpoints', checkpoints, 'id'),
    removeRows('exams', exams, 'id'),
    removeRows('notes', notes, 'id'),
    removeRows('drafts', drafts, 'id'),
    removeRows('watchLater', watchLater, 'id'),
    removeRows('mistakes', mistakes, 'id'),
  ]);
  await updateSchemaVersion(transaction, databaseVersion);
}

const migrations: readonly {
  version: number;
  stores: Record<string, string | null>;
  upgrade?: (transaction: Transaction) => Promise<void>;
}[] = [
  { version: 1, stores: v1Stores },
  { version: 2, stores: v2Stores, upgrade: upgradeV1 },
  {
    version: 3,
    stores: { ...v2Stores, watchLater: 'id' },
    upgrade: (transaction) => updateSchemaVersion(transaction, 3),
  },
  {
    version: 4,
    stores: v4Stores,
    upgrade: (transaction) => updateSchemaVersion(transaction, 4),
  },
  {
    version: databaseVersion,
    stores: v4Stores,
    upgrade: upgradeV4,
  },
];

/** Register every database version in order so existing databases can be upgraded in place. */
export function registerMigrations(db: Dexie) {
  for (const { version, stores, upgrade } of migrations) {
    const definition = db.version(version).stores(stores);
    if (upgrade) definition.upgrade(upgrade);
  }
}
