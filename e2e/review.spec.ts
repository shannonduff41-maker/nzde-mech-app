import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const lesson = '/p/DE0000/m/m01/l/l01';

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags([
      'wcag2a',
      'wcag2aa',
      'wcag21a',
      'wcag21aa',
      'wcag22a',
      'wcag22aa',
    ])
    .analyze();
  expect(violations).toEqual([]);
}

async function setReviewCap(page: Page, reviewCap: number) {
  await page.evaluate(
    (cap) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('diploma-mech');
        open.onerror = () => {
          reject(open.error ?? new Error('Cannot open study storage.'));
        };
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('profile', 'readwrite');
          tx.objectStore('profile').put({
            id: 'me',
            name: '',
            officialResults: {},
            settings: { reviewCap: cap },
            updatedAt: new Date().toISOString(),
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error ?? new Error('Cannot save the review limit.'));
          };
        };
      }),
    reviewCap,
  );
}

test('reviews studied cards offline, saves grades and answers, enforces the daily cap, and passes axe', async ({
  page,
  context,
}, testInfo) => {
  const day = new Date('2026-11-26T20:00:00.000Z');
  await page.clock.install({ time: day });
  await page.goto('/review');
  await expect(
    page.getByRole('heading', { name: 'No cards to review yet' }),
  ).toBeVisible();
  await page.goto(lesson);
  const finish = page.getByRole('button', { name: 'Mark lesson complete' });
  await expect(finish).toBeEnabled();
  await page.goto('/review');
  await expect(page.getByText('0 cards ready today')).toBeVisible();
  await page.goto(lesson);
  await finish.click();
  await expect(
    page.getByText('Lesson complete', { exact: true }),
  ).toBeVisible();
  await setReviewCap(page, 2);
  await page.goto('/review');
  await expect(page.getByText('2 cards ready today')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /What does the area/u }),
  ).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);

  const show = page.getByRole('button', { name: 'Show answer' });
  await show.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: 'Answer', exact: true }),
  ).toBeFocused();
  await page.reload();
  await expect(page.getByText('Signed displacement.')).toBeVisible();
  await axe(page);
  await page.getByRole('button', { name: 'I recalled it quickly' }).click();
  await expect(
    page.getByRole('heading', { name: 'Review saved' }),
  ).toBeFocused();
  await expect(page.getByText('Easy.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next card' }).click();

  const heading = page.getByRole('heading', {
    name: 'Speed and distance of a test trolley',
  });
  await expect(heading).toBeFocused();
  const stem = page.getByText(/straight, level test track/u);
  const original = await stem.innerText();
  await page.evaluate(() => document.fonts.ready);
  const screenshot = testInfo.outputPath('review.png');
  await page.screenshot({ path: screenshot, scale: 'css' });
  await testInfo.attach('Review viewport', {
    path: screenshot,
    contentType: 'image/png',
  });
  await axe(page);

  const first = page.getByRole('region', { name: 'Step 1', exact: true });
  const answer = first.getByRole('textbox', { name: 'Answer', exact: true });
  if (testInfo.project.use.hasTouch) {
    await answer.tap();
    await expect(answer).toBeFocused();
  }
  await answer.fill('-1');
  await first
    .getByRole('combobox', { name: 'Choose a unit' })
    .selectOption('m/s');
  await expect(page.getByText('Saved on this device.')).toBeVisible();
  await page.reload();
  await expect(stem).toHaveText(original);
  await expect(answer).toHaveValue('-1');
  await expect(
    first.getByRole('textbox', { name: 'Unit', exact: true }),
  ).toHaveValue('m/s');
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByRole('heading', { name: 'Results' })).toBeFocused();
  await expect(page.getByText('Again.', { exact: true })).toBeVisible();
  await axe(page);
  await page.reload();
  await expect(page.getByText('Again.', { exact: true })).toBeVisible();

  await page.clock.fastForward(15 * 60_000);
  await page.getByRole('button', { name: 'Next card' }).click();
  await expect(
    page.getByText(
      'You’ve reached your daily review limit. Come back tomorrow.',
    ),
  ).toBeVisible();
  await page.clock.setSystemTime(new Date('2026-11-27T20:00:00.000Z'));
  await page.reload();
  await expect(heading).toBeVisible();
  await expect(stem).not.toHaveText(original);
  await expect(answer).toBeEmpty();
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(heading).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
