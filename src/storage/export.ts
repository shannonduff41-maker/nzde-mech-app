import Dexie from 'dexie';

import { backupFormat, backupVersion } from './backup-format';
import { checksum } from './checksum';
import { studyDatabase } from './repositories';
import {
  backupTables,
  contentVersionId,
  hasEvidenceReferences,
} from './schema';

const filenameDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Pacific/Auckland',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Create a consistent backup and record the export time in the same database transaction. */
export function exportBackup(
  contentVersion: string,
  db = studyDatabase,
  now = new Date(),
) {
  const exportedAt = now.toISOString();
  const versionSeen = contentVersionId.parse(contentVersion);
  return db.transaction('rw', db.tables, async () => {
    const previous = await db.meta.get('lastBackupAt');
    if (!previous || Date.parse(previous.updatedAt) < now.getTime()) {
      await db.meta.put({
        key: 'lastBackupAt',
        value: exportedAt,
        updatedAt: exportedAt,
      });
    }
    const lastContent = await db.meta.get('contentVersion');
    if (lastContent?.value !== versionSeen) {
      await db.meta.put({
        key: 'contentVersion',
        value: versionSeen,
        updatedAt: exportedAt,
      });
    }
    const snapshot = await Promise.all(
      db.tables.map(async (table): Promise<[string, unknown]> => [
        table.name,
        await table.toArray(),
      ]),
    );
    const payload = {
      format: backupFormat,
      version: backupVersion,
      exportedAt,
      contentVersion: versionSeen,
      tables: backupTables
        .refine(hasEvidenceReferences)
        .parse(Object.fromEntries(snapshot)),
    };

    const sha256 = await Dexie.waitFor(checksum(payload));
    return {
      fileName: `diploma-mech-backup-${filenameDate.format(now)}.json`,
      json: JSON.stringify({ ...payload, sha256 }, null, 2),
    };
  });
}

/** Hand the backup file to the browser for download. */
export function downloadBackup({
  fileName,
  json,
}: Awaited<ReturnType<typeof exportBackup>>) {
  const url = URL.createObjectURL(
    new Blob([json], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}
