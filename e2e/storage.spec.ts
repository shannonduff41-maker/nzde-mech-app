import { readFile } from 'node:fs/promises';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Page, TestInfo } from '@playwright/test';

const note = {
  id: 1,
  uid: 'a639c92a-e853-4fe5-9960-55c719049b33',
  lessonId: 'DE4101.m01.l01',
  text: 'Remember to draw the free-body diagram.',
  bookmarked: true,
  updatedAt: '2026-11-22T00:00:00.000Z',
};

async function changeTestData(
  page: Page,
  action: 'seed' | 'wipe',
  notes = [note],
) {
  await page.evaluate(
    ({ action, notes }) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('diploma-mech');
        request.onerror = () => {
          reject(
            request.error ?? new Error('Could not open the test database.'),
          );
        };
        request.onsuccess = () => {
          const db = request.result;
          const stores = Array.from(db.objectStoreNames);
          const tx = db.transaction(stores, 'readwrite');
          if (action === 'seed') {
            const store = tx.objectStore('notes');
            store.clear();
            for (const row of notes) store.add(row);
          } else {
            for (const name of stores) tx.objectStore(name).clear();
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(
              tx.error ??
                new Error('Could not seed or wipe the test database.'),
            );
          };
        };
      }),
    { action, notes },
  );
}

async function download(page: Page, testInfo: TestInfo, name: string) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(
    /^diploma-mech-backup-\d{4}-\d{2}-\d{2}\.json$/,
  );
  const path = testInfo.outputPath(name);
  await file.saveAs(path);
  await expect(
    page
      .getByRole('region', { name: 'Storage and backups' })
      .getByRole('status'),
  ).toHaveText('Backup download started.');
  return path;
}

async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready);
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path, scale: 'css' });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

test('download a backup, wipe browser data and restore a saved note through Settings', async ({
  page,
}, testInfo) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://127.0.0.1:4173')
      external.push(request.url());
  });

  await page.goto('/settings');
  await expect(page.getByText('None yet')).toBeVisible();
  await changeTestData(page, 'seed');
  const saved = await download(page, testInfo, 'saved.json');
  await attachScreenshot(page, testInfo, 'storage-settings');

  await changeTestData(page, 'wipe');
  await page.reload();
  await expect(page.getByText('None yet')).toBeVisible();
  const empty = await download(page, testInfo, 'wiped.json');
  expect(await readFile(empty, 'utf8')).not.toContain(note.text);

  const picker = page.getByLabel('Import a backup');
  await picker.setInputFiles(saved);
  const dialog = page.getByRole('dialog', { name: 'Preview backup' });
  await expect(dialog).toBeVisible();
  const contents = dialog.getByText('Records in this backup', { exact: true });
  await contents.click();
  const noteCount = dialog
    .locator('dl > div')
    .filter({ has: page.getByText('Notes and bookmarks', { exact: true }) });
  await expect(noteCount.getByText('1', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /^Merge/ })).toBeChecked();

  const tags = [
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22a',
    'wcag22aa',
  ];
  for (const theme of ['light', 'high-contrast', 'e-ink']) {
    await page.locator('html').evaluate((element, theme) => {
      element.dataset.theme = theme;
    }, theme);
    expect(
      (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
    ).toEqual([]);
  }
  await page.locator('html').evaluate((element) => {
    element.dataset.theme = 'light';
  });
  await contents.click();
  await attachScreenshot(page, testInfo, 'backup-preview');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await picker.setInputFiles(saved);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('radio', { name: /^Replace/ }).check();
  const confirm = dialog.getByRole('button', { name: 'Replace study records' });
  await confirm.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(
    page
      .getByRole('region', { name: 'Storage and backups' })
      .getByRole('status'),
  ).toHaveText('Backup imported. Your study records are ready.');
  await page.reload();
  const restored = await download(page, testInfo, 'restored.json');
  expect(await readFile(restored, 'utf8')).toContain(note.text);
  await page.getByRole('button', { name: 'Rebuild evidence' }).click();
  await expect(
    page
      .getByRole('region', { name: 'Storage and backups' })
      .getByRole('status'),
  ).toHaveText('Evidence rebuilt from saved attempts. 0 events available.');
  expect(external).toEqual([]);
});

test('previews added, updated and kept records before merging a backup', async ({
  page,
}, testInfo) => {
  const newer = { ...note, text: 'Newer backup note' };
  const tie = {
    ...note,
    id: 2,
    uid: 'a639c92a-e853-4fe5-9960-55c719049b34',
    text: 'Backup copy with the same timestamp',
  };
  const fromBackup = {
    ...note,
    id: 3,
    uid: 'a639c92a-e853-4fe5-9960-55c719049b35',
    text: 'Backup-only note',
  };
  const localOnly = {
    ...fromBackup,
    uid: 'a639c92a-e853-4fe5-9960-55c719049b36',
    text: 'Local-only note',
  };
  await page.goto('/settings');
  await expect(page.getByText('None yet')).toBeVisible();
  await changeTestData(page, 'seed', [newer, tie, fromBackup]);
  const saved = await download(page, testInfo, 'merge-source.json');
  await changeTestData(page, 'seed', [
    {
      ...newer,
      id: 4,
      updatedAt: '2026-11-21T00:00:00.000Z',
      text: 'Older local note',
    },
    { ...tie, text: 'Local copy with the same timestamp' },
    localOnly,
  ]);

  await page.getByLabel('Import a backup').setInputFiles(saved);
  const dialog = page.getByRole('dialog', { name: 'Preview backup' });
  const summary = dialog.getByRole('region', { name: 'Merge preview' });
  async function expectCount(label: string, count: string) {
    await expect(
      summary.locator('dl > div').filter({ hasText: label }).locator('dd'),
    ).toHaveText(count);
  }
  await expectCount('Records to add', '1');
  await expectCount('Records to update', '1');
  await expectCount('Records to keep', '5');
  await expect(summary).toBeInViewport({ ratio: 1 });
  await expect(
    dialog.getByRole('button', { name: 'Merge backup' }),
  ).toBeInViewport({ ratio: 1 });
  await attachScreenshot(page, testInfo, 'merge-preview');

  await dialog.getByRole('radio', { name: /^Replace/ }).check();
  await expect(summary).toBeHidden();
  await dialog.getByRole('radio', { name: /^Merge/ }).check();
  await dialog.getByRole('button', { name: 'Merge backup' }).click();
  await expect(dialog).toBeHidden();
  const mergedFile = await download(page, testInfo, 'merged.json');
  const merged = await readFile(mergedFile, 'utf8');
  for (const text of [
    newer.text,
    fromBackup.text,
    localOnly.text,
    'Local copy with the same timestamp',
  ]) {
    expect(merged).toContain(text);
  }
  expect(merged).not.toContain('Older local note');
  expect(merged).not.toContain(tie.text);
});

test('a damaged file shows a readable error and the preview reflows at 320 px', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/settings');
  const picker = page.getByLabel('Import a backup');
  await picker.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  });
  await expect(page.getByRole('alert')).toHaveText(
    'This file couldn’t be read as a backup. Choose a Diploma Mech JSON backup.',
  );
  const file = await download(page, testInfo, 'reflow.json');
  await picker.setInputFiles(file);
  const dialog = page.getByRole('dialog', { name: 'Preview backup' });
  await expect(dialog).toBeVisible();
  const overflows = await dialog.evaluate(
    (element) => element.scrollWidth > element.clientWidth,
  );
  expect(overflows).toBe(false);
  await attachScreenshot(page, testInfo, 'backup-preview-320');
});
