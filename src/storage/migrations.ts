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
} satisfies Record<keyof BackupTables, string>;

const v2Stores = {
  ...v1Stores,
  attempts: '++id,&uid,[templateId+at],loId,skillId',
  evidence: '++id,&uid,skillId,loId,at',
  reviewLog: '++id,&uid,cardId',
  checkpoints: '++id,&uid,moduleId',
  exams: '++id,&uid,paper',
  notes: '++id,&uid,lessonId',
  drafts: '++id,&uid',
} satisfies Record<keyof BackupTables, string>;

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
    Object.entries(upgraded).map(([name, rows]) =>
      transaction.table(name).bulkPut(rows),
    ),
  );
  await transaction.table('meta').put({
    key: 'schemaVersion',
    value: databaseVersion,
    updatedAt: new Date().toISOString(),
  });
}

const migrations: readonly {
  version: number;
  stores: Record<string, string | null>;
  upgrade?: (transaction: Transaction) => Promise<void>;
}[] = [
  { version: 1, stores: v1Stores },
  { version: databaseVersion, stores: v2Stores, upgrade: upgradeV1 },
];

/** Register every database version in order so existing databases can be upgraded in place. */
export function registerMigrations(db: Dexie) {
  for (const { version, stores, upgrade } of migrations) {
    const definition = db.version(version).stores(stores);
    if (upgrade) definition.upgrade(upgrade);
  }
}
