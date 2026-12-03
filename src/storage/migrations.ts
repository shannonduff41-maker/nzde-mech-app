import Dexie from 'dexie';

import { databaseVersion } from './database-info';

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
    version: databaseVersion,
    stores: {
      ...v2Stores,
      watchLater: 'id',
      mistakes: 'id,skillId,at',
    } satisfies Record<keyof BackupTables, string>,
    upgrade: (transaction) => updateSchemaVersion(transaction, databaseVersion),
  },
];

/** Register every database version in order so existing databases can be upgraded in place. */
export function registerMigrations(db: Dexie) {
  for (const { version, stores, upgrade } of migrations) {
    const definition = db.version(version).stores(stores);
    if (upgrade) definition.upgrade(upgrade);
  }
}
