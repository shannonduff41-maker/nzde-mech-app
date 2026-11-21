import { z } from 'zod';

import { rebuildEvidenceRows } from './evidence';
import { backupTables, contentVersionId, timestamp } from './schema';

export const backupVersion = 1;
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
    tables: backupTables.omit({ evidence: true }),
  }),
  z.strictObject({
    ...fields,
    version: z.literal(backupVersion),
    tables: backupTables,
  }),
]);

const header = z.object({ format: fields.format, version: z.int() });

/** A readable diagnosis for a backup file that could not be validated. */
export class BackupFileError extends Error {}

/** Hash UTF-8 JSON with recursively sorted object keys. Array order is significant. */
export async function checksum(value: unknown) {
  const canonical = JSON.stringify(value, (_key, child: unknown) => {
    if (child === null || typeof child !== 'object' || Array.isArray(child))
      return child;
    const entries: [string, unknown][] = Object.entries(child);
    return Object.fromEntries(
      entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  });
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical),
  );
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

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
  if (version !== 0 && version !== backupVersion) {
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
    payload.version === 0
      ? {
          ...payload.tables,
          evidence: rebuildEvidenceRows(payload.tables.attempts),
        }
      : payload.tables;
  return { exportedAt, contentVersion, version, tables };
}
