import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const paper = '/p/DE5304';
const module = '/p/DE0000/m/m02';
const lesson = `${module}/l/l01`;
const practice = '/practice/DE0000.m02.l01';

async function axe(page: Page) {
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(report.violations).toEqual([]);
}

test('official passes update individual requirements, persist offline and can be withdrawn', async ({
  page,
  context,
}, testInfo) => {
  const requirement = page.getByText(
    'Master DE4101 Engineering Fundamentals or record an official pass in Settings.',
  );
  const other = page.getByText(
    'Master DE4102 Engineering Mathematics 1 or record an official pass in Settings.',
  );
  await page.goto(paper);
  await expect(page.getByText('Locked because…')).toBeVisible();
  await expect(requirement).toBeVisible();
  await expect(other).toBeVisible();
  await axe(page);
  await page.evaluate(() => document.fonts.ready);
  const path = testInfo.outputPath('paper-prerequisites.png');
  await page.screenshot({ path, scale: 'css' });
  await testInfo.attach('Paper lock reasons', {
    path,
    contentType: 'image/png',
  });

  await page.getByRole('link', { name: 'Open study settings' }).click();
  const fundamentals = page.getByRole('checkbox', {
    name: 'DE4101 Engineering Fundamentals',
  });
  await expect(fundamentals).not.toBeChecked();
  await fundamentals.press('Space');
  await expect(fundamentals).toBeChecked();
  await expect(page.getByText('Study settings saved.')).toBeVisible();
  await axe(page);
  await page.reload();
  await expect(fundamentals).toBeChecked();
  await page.goto(paper);
  await expect(requirement).toHaveCount(0);
  await expect(other).toBeVisible();

  await page.goto('/settings');
  const mathematics = page.getByRole('checkbox', {
    name: 'DE4102 Engineering Mathematics 1',
  });
  await mathematics.click();
  await expect(mathematics).toBeChecked();
  await expect(page.getByText('Study settings saved.')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto(paper);
  await expect(
    page.getByRole('heading', { name: 'Electrical Fundamentals' }),
  ).toBeVisible();
  await expect(page.getByText('Locked because…')).toHaveCount(0);
  await page.goto('/settings');
  await fundamentals.click();
  await expect(fundamentals).not.toBeChecked();
  await expect(page.getByText('Study settings saved.')).toBeVisible();
  await page.goto(paper);
  await expect(requirement).toBeVisible();
  await expect(other).toHaveCount(0);
});

test('module and lesson gates hold study-ahead evidence until prerequisites are met', async ({
  page,
}) => {
  const score = page.getByText('Reach 70% on LO1 in Straight-line motion.');
  const checkpoint = page.getByText(
    'Pass the Straight-line motion checkpoint with at least 80%.',
  );
  await page.goto(module);
  await expect(score).toBeVisible();
  await expect(checkpoint).toBeVisible();
  await axe(page);

  await page.goto(lesson);
  await expect(
    page.getByRole('heading', { name: 'Checking a change in speed' }),
  ).toBeVisible();
  await expect(score).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Mark lesson complete' }),
  ).toHaveCount(0);
  await axe(page);

  await page.goto(practice);
  await expect(score).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check answers' })).toHaveCount(
    0,
  );
  await page.getByRole('link', { name: 'Open study settings' }).click();
  const studyAhead = page.getByRole('checkbox', { name: 'Allow study ahead' });
  await studyAhead.click();
  await expect(studyAhead).toBeChecked();
  await expect(page.getByText('Study settings saved.')).toBeVisible();

  await page.goto(lesson);
  await expect(page.getByText('Studying ahead')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Mark lesson complete' }),
  ).toBeVisible();
  await axe(page);
  await page.goto(practice);
  await expect(page.getByText('Studying ahead')).toBeVisible();
  await page.getByRole('textbox', { name: 'Answer', exact: true }).fill('0');
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();

  const saved = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('diploma-mech');
      open.onsuccess = () => {
        resolve(open.result);
      };
      open.onerror = () => {
        reject(open.error ?? new Error('Could not open progress.'));
      };
    });
    try {
      const stores = ['attempts', 'evidence'];
      return await Promise.all(
        stores.map(
          (store) =>
            new Promise<unknown[]>((resolve, reject) => {
              const read = db.transaction(store).objectStore(store).getAll();
              read.onsuccess = () => {
                resolve(read.result);
              };
              read.onerror = () => {
                reject(read.error ?? new Error('Could not read progress.'));
              };
            }),
        ),
      );
    } finally {
      db.close();
    }
  });
  expect(saved).toMatchObject([
    [{ ahead: true, aheadFrom: 'DE0000.m02', masteryCredit: 0 }],
    [{ ahead: true, aheadFrom: 'DE0000.m02', masteryCredit: 0 }],
  ]);
  await page.goto('/practice/weak-spots');
  await expect(
    page.getByRole('heading', { name: 'No weak spots to practise yet' }),
  ).toBeVisible();

  await page.goto('/settings');
  await studyAhead.click();
  await expect(studyAhead).not.toBeChecked();
  await expect(page.getByText('Study settings saved.')).toBeVisible();
  await page.goto(practice);
  await expect(score).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Results' })).toHaveCount(0);

  // A checkpoint runner lands in P1-17. Seed the repository's existing result format.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('diploma-mech');
        open.onerror = () => {
          reject(open.error ?? new Error('Could not open progress.'));
        };
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['evidence', 'checkpoints'], 'readwrite');
          const at = new Date(Date.now() - 60_000).toISOString();
          const attemptUid = crypto.randomUUID();
          const skillId = 'DE0000.LO1.s01';
          tx.objectStore('evidence').add({
            at,
            attemptUid,
            uid: `${attemptUid}:${skillId}`,
            skillId,
            loId: 'DE0000.LO1',
            templateId: 'DE0000.m01.t.acceleration-notation',
            difficulty: 'exam',
            scoreFraction: 1,
            masteryCredit: 1,
            timed: true,
            unaidedCorrect: true,
          });
          tx.objectStore('checkpoints').add({
            uid: crypto.randomUUID(),
            moduleId: 'DE0000.m01',
            at,
            percent: 80,
            passed: true,
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error ?? new Error('Could not set checkpoint progress.'));
          };
        };
      }),
  );
  await page.goto(lesson);
  await expect(
    page.getByRole('button', { name: 'Mark lesson complete' }),
  ).toBeVisible();
  await expect(page.getByText('Studying ahead')).toHaveCount(0);
  await page.goto('/practice/weak-spots');
  await expect(
    page.getByRole('button', { name: 'Check answers' }),
  ).toBeVisible();
  await page.goto(practice);
  await expect(page.getByText('Recorded as study-ahead work.')).toBeVisible();
});
