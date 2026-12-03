import { z } from 'zod';

import { checksum } from './checksum';
import {
  migrateLegacyTables,
  legacyTables,
  migrateV2Tables,
  v2Tables,
  migrateV3Tables,
  v3Tables,
} from './legacy-storage';
import {
  backupTables,
  contentVersionId,
  hasEvidenceReferences,
  timestamp,
} from './schema';

export const backupVersion = 4;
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
      'This file couldn’t be read as a backup. Choose a Diploma Mech JSON backup.',
    );
  }

  const identification = header.safeParse(raw);
  if (!identification.success || raw === null || typeof raw !== 'object') {
    throw new BackupFileError(
      'This file isn’t a Diploma Mech backup. Choose a backup downloaded from Settings.',
    );
  }
  const { version } = identification.data;
  if (
    version !== 0 &&
    version !== 1 &&
    version !== 2 &&
    version !== 3 &&
    version !== backupVersion
  ) {
    throw new BackupFileError(
      'This backup version isn’t supported. Try the version of Diploma Mech that created it.',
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
  const tables =
    payload.version === backupVersion
      ? payload.tables
      : payload.version === 3
        ? migrateV3Tables(payload.tables)
        : payload.version === 2
          ? migrateV2Tables(payload.tables)
          : await migrateLegacyTables(payload.tables);
  if (!backupTables.refine(hasEvidenceReferences).safeParse(tables).success) {
    throw new BackupFileError(
      'This backup has missing or invalid data. Try another backup file.',
    );
  }
  return { exportedAt, contentVersion, version, tables };
}
