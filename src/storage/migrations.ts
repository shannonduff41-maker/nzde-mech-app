import type { BackupTables } from './schema';
import type Dexie from 'dexie';
import type { Transaction } from 'dexie';

export const databaseVersion = 1;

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

const migrations: readonly {
  version: number;
  stores: Record<string, string | null>;
  upgrade?: (transaction: Transaction) => Promise<void>;
}[] = [{ version: 1, stores: v1Stores }];

/** Register every database version in order so existing databases can be upgraded in place. */
export function registerMigrations(db: Dexie) {
  for (const { version, stores, upgrade } of migrations) {
    const definition = db.version(version).stores(stores);
    if (upgrade) definition.upgrade(upgrade);
  }
}
