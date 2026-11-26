import { useEffect, useState } from 'react';
import { useRevalidator } from 'react-router';

import styles from './settings.module.css';
import { holdUpdate, useUpdateGuard } from '../../pwa/update-guard';
import { BackupFileError } from '../../storage/backup-format';
import {
  formatStorageBytes,
  getStorageUsage,
} from '../../storage/browser-storage';
import { downloadBackup, exportBackup } from '../../storage/export';
import { prepareImport } from '../../storage/import';
import { studyRepositories } from '../../storage/repositories';
import { Button } from '../../ui/components/button';
import { Card } from '../../ui/components/card';
import { Dialog } from '../../ui/components/dialog';
import { Disclosure } from '../../ui/components/disclosure';

import type { ImportMode, ImportPreview } from '../../storage/import';

type StorageSummary = Awaited<ReturnType<typeof getStorageUsage>> & {
  lastBackupAt?: string | undefined;
};

const localDate = new Intl.DateTimeFormat('en-NZ', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Pacific/Auckland',
});

async function readSummary(): Promise<StorageSummary> {
  const [usage, backup] = await Promise.allSettled([
    getStorageUsage(),
    studyRepositories.meta.get('lastBackupAt'),
  ]);
  const row = backup.status === 'fulfilled' ? backup.value : undefined;
  return {
    persistent: undefined,
    ...(usage.status === 'fulfilled' ? usage.value : undefined),
    lastBackupAt: row?.key === 'lastBackupAt' ? row.value : undefined,
  };
}

/** Manage local storage, backup files and the evidence projection. */
export function StorageSettings() {
  const { revalidate } = useRevalidator();
  const [summary, setSummary] = useState<StorageSummary>();
  const [preview, setPreview] = useState<ImportPreview>();
  const [mode, setMode] = useState<ImportMode>('merge');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  useUpdateGuard(preview !== undefined);

  useEffect(() => {
    let active = true;
    void readSummary().then((result) => {
      if (active) setSummary(result);
    });
    return () => {
      active = false;
    };
  }, []);

  async function run(action: () => Promise<void>, failure: string) {
    const releaseUpdate = holdUpdate();
    setBusy(true);
    setStatus('');
    setError('');
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
      releaseUpdate();
    }
  }

  function startPreview(file: File) {
    void run(async () => {
      const json = await file.text();
      try {
        setPreview(await prepareImport(json));
        setMode('merge');
      } catch (error) {
        setError(
          error instanceof BackupFileError
            ? error.message
            : 'The backup couldn’t be checked. Try again.',
        );
      }
    }, 'This file couldn’t be opened. Choose another backup file.');
  }

  return (
    <Card>
      <section className={styles.storage} aria-labelledby="storage-heading">
        <h2 id="storage-heading">Storage and backups</h2>
        <dl className={styles.storageDetails}>
          <dt>Browser storage</dt>
          <dd>
            {summary?.usage === undefined
              ? summary
                ? 'Estimate unavailable'
                : 'Checking…'
              : `${formatStorageBytes(summary.usage)} used${summary.quota === undefined ? '' : ` of ${formatStorageBytes(summary.quota)} available`}`}
            {summary?.persistent === true && ' · Persistent storage granted'}
          </dd>
          <dt>Last backup</dt>
          <dd>
            {summary ? (
              summary.lastBackupAt ? (
                <time dateTime={summary.lastBackupAt}>
                  {localDate.format(new Date(summary.lastBackupAt))}
                </time>
              ) : (
                'None yet'
              )
            ) : (
              'Checking…'
            )}
          </dd>
        </dl>

        <div className={styles.storageActions}>
          <p>
            Save a copy of your progress, notes and drafts to keep or move to
            another device.
          </p>
          <Button
            disabled={busy}
            onClick={() => {
              void run(async () => {
                downloadBackup(await exportBackup(__CONTENT_VERSION__));
                setSummary(await readSummary());
                setStatus('Backup download started.');
              }, 'The backup couldn’t be downloaded. Try again.');
            }}
          >
            Download backup
          </Button>
        </div>

        <div className={styles.storageActions}>
          <label htmlFor="backup-file">Import a backup</label>
          <input
            className={styles.file}
            id="backup-file"
            type="file"
            accept=".json,application/json"
            aria-describedby="backup-file-help"
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) startPreview(file);
            }}
          />
          <p id="backup-file-help">
            Choose a Diploma Mech backup to preview its contents.
          </p>
        </div>

        <div className={styles.storageActions}>
          <p>
            Regenerate mastery evidence from the attempts saved on this device.
          </p>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              void run(async () => {
                const count = await studyRepositories.evidence.rebuild();
                setSummary(await readSummary());
                setStatus(
                  `Evidence rebuilt from saved attempts. ${count.toLocaleString('en-NZ')} ${count === 1 ? 'event' : 'events'} available.`,
                );
              }, 'Evidence couldn’t be rebuilt. Try again.');
            }}
          >
            Rebuild evidence
          </Button>
        </div>

        <p className={styles.feedback} role="status">
          {status}
        </p>
        <p className={styles.feedback} role="alert">
          {preview ? '' : error}
        </p>

        <Dialog
          title="Preview backup"
          open={preview !== undefined}
          onDismiss={() => {
            if (!busy) {
              setPreview(undefined);
              setError('');
            }
          }}
        >
          {preview && (
            <div className={styles.storage}>
              <p>
                Saved{' '}
                <time dateTime={preview.exportedAt}>
                  {localDate.format(new Date(preview.exportedAt))}
                </time>
                .
                {preview.upgraded &&
                  ' This older backup will be upgraded during import.'}
              </p>
              <fieldset className={styles.themes} disabled={busy}>
                <legend>Import mode</legend>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === 'merge'}
                    onChange={() => {
                      setMode('merge');
                    }}
                  />
                  <span>
                    Merge{' '}
                    <small>
                      Combine study history and use the newest edits. Tied edits
                      keep the copy on this device.
                    </small>
                  </span>
                </label>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === 'replace'}
                    onChange={() => {
                      setMode('replace');
                    }}
                  />
                  <span>
                    Replace{' '}
                    <small>
                      Delete all study records on this device and restore the
                      records in this backup.
                    </small>
                  </span>
                </label>
              </fieldset>
              {mode === 'merge' && (
                <section aria-labelledby="merge-summary-heading">
                  <h3 id="merge-summary-heading">Merge preview</h3>
                  <dl className={styles.counts}>
                    <div>
                      <dt>Records to add</dt>
                      <dd>
                        {preview.mergeCounts.added.toLocaleString('en-NZ')}
                      </dd>
                    </div>
                    <div>
                      <dt>Records to update</dt>
                      <dd>
                        {preview.mergeCounts.updated.toLocaleString('en-NZ')}
                      </dd>
                    </div>
                    <div>
                      <dt>Records to keep</dt>
                      <dd>
                        {preview.mergeCounts.kept.toLocaleString('en-NZ')}
                      </dd>
                    </div>
                    {preview.mergeCounts.removedEvidence > 0 && (
                      <div>
                        <dt>Stale evidence events to remove</dt>
                        <dd>
                          {preview.mergeCounts.removedEvidence.toLocaleString(
                            'en-NZ',
                          )}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>
              )}
              <Disclosure label="Records in this backup">
                <dl className={styles.counts}>
                  {preview.counts.map(({ label, count }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{count.toLocaleString('en-NZ')}</dd>
                    </div>
                  ))}
                </dl>
              </Disclosure>
              <div className={styles.storageActions}>
                <Button
                  disabled={busy}
                  onClick={() => {
                    void run(async () => {
                      await preview.apply(mode);
                      await revalidate();
                      setPreview(undefined);
                      setSummary(await readSummary());
                      setStatus(
                        'Backup imported. Your study records are ready.',
                      );
                    }, 'The backup couldn’t be imported. Your study records were left as they were. Try again.');
                  }}
                >
                  {busy
                    ? 'Importing…'
                    : mode === 'merge'
                      ? 'Merge backup'
                      : 'Replace study records'}
                </Button>
                <p className={styles.feedback} role="alert">
                  {error}
                </p>
              </div>
            </div>
          )}
        </Dialog>
      </section>
    </Card>
  );
}
