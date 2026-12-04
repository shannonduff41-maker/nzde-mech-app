import 'fake-indexeddb/auto';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';

import { StorageSettings } from './storage-settings';
import { backupFormat } from '../../storage/backup-format';
import { checksum } from '../../storage/checksum';
import { exportBackup } from '../../storage/export';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
});

function renderSettings() {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  const router = createMemoryRouter([
    { path: '/', Component: StorageSettings, loader: () => null },
  ]);
  render(<RouterProvider router={router} />);
}

function chooseBackup(text: () => Promise<string>) {
  const file = Object.assign(new File([''], 'backup.json'), { text });
  fireEvent.change(screen.getByLabelText('Import a backup'), {
    target: { files: [file] },
  });
}

test('downloads a branded backup, previews it and replaces study records', async () => {
  const create = vi.fn().mockReturnValue('blob:backup');
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL: create,
      revokeObjectURL: vi.fn(),
    }),
  );
  const anchor = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toMatch(
        /^mechstudy-backup-\d{4}-\d{2}-\d{2}\.json$/u,
      );
    });
  vi.stubGlobal('navigator', {
    userAgent: navigator.userAgent,
    storage: {
      estimate: () => Promise.resolve({ usage: 1024, quota: 2048 }),
      persisted: () => Promise.resolve(true),
    },
  });
  renderSettings();
  expect(await screen.findByText(/Persistent storage granted/u)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Download backup' }));
  expect(await screen.findByText('Backup download started.')).toBeTruthy();
  expect(create).toHaveBeenCalledOnce();
  expect(anchor).toHaveBeenCalledOnce();

  const at = '2026-12-04T03:00:00.000Z';
  const legacy = {
    format: backupFormat,
    contentVersion: 'legacy',
    version: 0,
    exportedAt: at,
    tables: {
      profile: [],
      attempts: [],
      cards: [],
      reviewLog: [],
      lessonProgress: [],
      checkpoints: [],
      exams: [],
      notes: [],
      drafts: [],
      meta: [],
    },
  };
  const json = JSON.stringify({ ...legacy, sha256: await checksum(legacy) });
  chooseBackup(() => Promise.resolve(json));
  expect(
    await screen.findByText(/This older backup will be upgraded/u),
  ).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Merge preview' })).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: /^Replace/u }));
  expect(screen.queryByRole('heading', { name: 'Merge preview' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: /^Merge/u }));
  fireEvent.click(screen.getByRole('radio', { name: /^Replace/u }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Replace study records' }),
  );
  expect(
    await screen.findByText('Backup imported. Your study records are ready.'),
  ).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Rebuild evidence' }));
  expect(await screen.findByText(/Evidence rebuilt/u)).toBeTruthy();
});

test('reports damaged and unreadable files and can dismiss a valid preview', async () => {
  renderSettings();
  await screen.findByRole('heading', { name: 'Storage and backups' });
  chooseBackup(() => Promise.resolve('damaged'));
  expect(
    await screen.findByText(/Choose a MechStudy JSON backup/u),
  ).toBeTruthy();
  chooseBackup(() => Promise.reject(new Error('Unreadable')));
  expect(await screen.findByText(/Choose another backup file/u)).toBeTruthy();
  const { json } = await exportBackup('fixture');
  chooseBackup(() => Promise.resolve(json));
  expect(
    await screen.findByRole('heading', { name: 'Preview backup' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('heading', { name: 'Preview backup' })).toBeNull();
});
