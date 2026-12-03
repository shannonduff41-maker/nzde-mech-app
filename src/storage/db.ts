import Dexie from 'dexie';

import { databaseVersion, studyDatabaseName } from './database-info';
import { registerMigrations } from './migrations';

import type { BackupTables } from './schema';
import type { DexieOptions, EntityTable } from 'dexie';

type Row<Name extends keyof BackupTables> = BackupTables[Name][number];

/** Local study records. Application callers use the repositories to access these tables. */
export class StudyDatabase extends Dexie {
  declare profile: EntityTable<Row<'profile'>, 'id'>;
  declare attempts: EntityTable<Row<'attempts'>, 'id'>;
  declare evidence: EntityTable<Row<'evidence'>, 'id'>;
  declare cards: EntityTable<Row<'cards'>, 'cardId'>;
  declare reviewLog: EntityTable<Row<'reviewLog'>, 'id'>;
  declare lessonProgress: EntityTable<Row<'lessonProgress'>, 'lessonId'>;
  declare checkpoints: EntityTable<Row<'checkpoints'>, 'id'>;
  declare exams: EntityTable<Row<'exams'>, 'id'>;
  declare notes: EntityTable<Row<'notes'>, 'id'>;
  declare drafts: EntityTable<Row<'drafts'>, 'id'>;
  declare meta: EntityTable<Row<'meta'>, 'key'>;
  declare mistakes: EntityTable<Row<'mistakes'>, 'id'>;
  declare watchLater: EntityTable<Row<'watchLater'>, 'id'>;

  constructor(name = studyDatabaseName, options?: DexieOptions) {
    super(name, options);
    registerMigrations(this);
    this.on('populate', async () => {
      await this.meta.add({
        key: 'schemaVersion',
        value: databaseVersion,
        updatedAt: new Date().toISOString(),
      });
    });
  }
}

export const studyDatabase = new StudyDatabase();
