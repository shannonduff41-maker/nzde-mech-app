import { z } from 'zod';

import { checksum } from './checksum';
import {
  migrateLegacyTables,
  legacyTables,
  migrateV2Tables,
  v2Tables,
  migrateV3Tables,
  v3Tables,
  v4Tables,
  migrateV4Tables,
} from './legacy-storage';
import { retainTheoryRecords } from './retired-subjects';
import {
  backupTables,
  contentVersionId,
  hasEvidenceReferences,
  timestamp,
} from './schema';

export const backupVersion = 5;
export const backupFormat = 'diploma-mech-backup';

const fields = {
  format: z.literal(backupFormat),
  exportedAt: timestamp,
  contentVersion: contentVersionId,
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
};

const formats = z.discriminatedUnion('version', [
  z.strictObject({
    ...fields,
    version: z.literal(0),
    tables: legacyTables.omit({ evidence: true }),
  }),
  z.strictObject({
    ...fields,
    version: z.literal(1),
    tables: legacyTables,
  }),
  z.strictObject({ ...fields, version: z.literal(2), tables: v2Tables }),
  z.strictObject({ ...fields, version: z.literal(3), tables: v3Tables }),
  z.strictObject({
    ...fields,
    version: z.literal(4),
    tables: v4Tables.refine(hasEvidenceReferences),
  }),
  z.strictObject({
    ...fields,
    version: z.literal(backupVersion),
    tables: backupTables.refine(hasEvidenceReferences),
  }),
]);

const header = z.object({ format: fields.format, version: z.int() });

/** A readable diagnosis for a backup file that could not be validated. */
export class BackupFileError extends Error {}

/** Validate the original format and checksum before upgrading a backup in memory. */
export async function readBackup(json: string) {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupFileError(
      'This file couldn’t be read as a backup. Choose a MechStudy JSON backup.',
    );
  }

  const identification = header.safeParse(raw);
  if (!identification.success || raw === null || typeof raw !== 'object') {
    throw new BackupFileError(
      'This file isn’t a MechStudy backup. Choose a backup downloaded from Settings.',
    );
  }
  const { version } = identification.data;
  if (
    version !== 0 &&
    version !== 1 &&
    version !== 2 &&
    version !== 3 &&
    version !== 4 &&
    version !== backupVersion
  ) {
    throw new BackupFileError(
      'This backup version isn’t supported. Try the version of MechStudy that created it.',
    );
  }

  const parsed = formats.safeParse(raw);
  if (!parsed.success) {
    throw new BackupFileError(
      'This backup has missing or invalid data. Try another backup file.',
    );
  }
  const { sha256, ...payload } = parsed.data;
  const rawPayload = Object.fromEntries(
    Object.entries(raw).filter(([key]) => key !== 'sha256'),
  );
  if (
    (await checksum(rawPayload)) !== sha256 ||
    (await checksum(payload)) !== sha256
  ) {
    throw new BackupFileError(
      'This backup has changed or is damaged. Try another backup file.',
    );
  }

  const { exportedAt, contentVersion } = payload;
  const legacyTables =
    payload.version === backupVersion || payload.version === 4
      ? payload.tables
      : payload.version === 3
        ? migrateV3Tables(payload.tables)
        : payload.version === 2
          ? migrateV2Tables(payload.tables)
          : await migrateLegacyTables(payload.tables);
  if (!hasEvidenceReferences(legacyTables)) {
    throw new BackupFileError(
      'This backup has missing or invalid data. Try another backup file.',
    );
  }
  const tables =
    payload.version === backupVersion
      ? retainTheoryRecords(payload.tables)
      : migrateV4Tables(v4Tables.parse(legacyTables));
  return { exportedAt, contentVersion, version, tables };
}
