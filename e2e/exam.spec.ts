import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Page, TestInfo } from '@playwright/test';

const path = '/exam/DE0000/mock-a';
const started = Date.parse('2026-11-27T00:00:00.000Z');

function at(page: Page, seconds: number) {
  return page.clock.setFixedTime(started + seconds * 1000);
}

function answer(page: Page) {
  return page.getByRole('textbox', { name: 'Answer', exact: true });
}

function saved(page: Page) {
  return page.getByText('Saved on this device.', { exact: true });
}

async function artefact(page: Page, info: TestInfo, label: string) {
  await page.evaluate(() => document.fonts.ready);
  await info.attach(label, {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
}

async function checkAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations).toEqual([]);
}

async function rows(page: Page, tables: string[]) {
  return page.evaluate(async (names) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('diploma-mech');
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('Could not open study storage.'));
      };
    });
    try {
      const transaction = db.transaction(names);
      return await Promise.all(
        names.map(
          (name) =>
            new Promise<unknown[]>((resolve, reject) => {
              const request = transaction.objectStore(name).getAll();
              request.onsuccess = () => {
                resolve(request.result);
              };
              request.onerror = () => {
                reject(
                  request.error ?? new Error('Could not read study records.'),
                );
              };
            }),
        ),
      );
    } finally {
      db.close();
    }
  }, tables);
}

test('reading locks inputs, writing resumes offline and timeout submits once', async ({
  page,
  context,
}) => {
  await at(page, 0);
  await page.goto(path);
  await page.getByRole('button', { name: 'Start mock exam' }).click();
  const timer = page.getByRole('timer', { name: 'Time remaining' });
  const submit = page.getByRole('button', { name: 'Submit exam', exact: true });
  await expect(timer).toHaveText('01:00');
  await expect(answer(page)).toBeDisabled();
  await expect(submit).toBeDisabled();
  await page.getByRole('button', { name: 'Flag for review' }).click();
  await expect(saved(page)).toBeVisible();

  await at(page, 60);
  await expect(timer).toHaveText('08:00');
  await expect(answer(page)).toBeEnabled();
  const stem = await page.getByText(/A trolley travels forwards/u).innerText();
  const motion = stem.match(/from (\d+)\s*m\/s to (\d+)\s*m\/s in (\d+)\s*s/u);
  expect(motion).not.toBeNull();
  const [, start, end, seconds] = motion ?? [];
  const acceleration = (
    (Number(end) - Number(start)) /
    Number(seconds)
  ).toFixed(2);
  await answer(page).fill(`${acceleration}e0`);
  await page.getByRole('textbox', { name: 'Unit', exact: true }).fill('m/s²');
  await expect(saved(page)).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  await at(page, 137);
  await context.setOffline(true);
  await page.reload();
  await expect(timer).toHaveText('06:43');
  await expect(answer(page)).toHaveValue(`${acceleration}e0`);
  await expect(
    page.getByRole('textbox', { name: 'Unit', exact: true }),
  ).toHaveValue('m/s²');
  await expect(
    page.getByRole('button', { name: 'Flag for review' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: /Question 1 Answered Flagged/u }),
  ).toHaveAttribute('aria-current', 'step');

  await at(page, 240);
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: '5 minutes of writing time remaining.' }),
  ).toHaveCount(1);
  await expect(timer).toHaveText('05:00');
  await at(page, 545);
  await expect(
    page.getByText('Time expired. Your answers were submitted automatically.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Results', exact: true }),
  ).toBeVisible();
  await expect(answer(page)).toBeDisabled();
  const section = page.getByRole('table', { name: 'By section' });
  await expect(
    section.getByRole('cell', { name: '1 / 1', exact: true }),
  ).toBeVisible();
  await expect(
    section.getByRole('cell', { name: '480 s', exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('table', { name: 'By learning outcome' })
      .getByRole('rowheader', { name: 'LO1' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText('Time expired. Your answers were submitted automatically.'),
  ).toBeVisible();
  const [exams, attempts, evidence] = await rows(page, [
    'exams',
    'attempts',
    'evidence',
  ]);
  expect(exams).toMatchObject([
    { phase: 'submitted', session: { lockedAt: started + 540000 } },
  ]);
  expect(attempts).toMatchObject([
    {
      context: 'exam',
      seed: 900,
      timed: true,
      mark: { awarded: 1, durationMs: 480000 },
    },
  ]);
  expect(evidence).toMatchObject([{ scoreFraction: 1, timed: true }]);
});

test('checkpoint keeps the calculator, flags questions and stores a manually submitted result', async ({
  page,
}) => {
  await at(page, 0);
  await page.goto('/checkpoint/DE0000.m01');
  await page.getByRole('button', { name: 'Start checkpoint' }).click();
  await expect(page.getByRole('timer')).toHaveText('08:00');
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();
  await expect(
    page.getByRole('button', { name: /hint|reveal solution/u }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Calculator', exact: true }).click();
  const calculator = page.getByRole('dialog', {
    name: 'Scientific calculator',
  });
  await expect(
    calculator.getByRole('textbox', { name: 'Expression' }),
  ).toBeVisible();
  await calculator.getByRole('button', { name: 'Close', exact: true }).click();

  await at(page, 20);
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(
    page.getByRole('heading', { name: /^Question 2\./u }),
  ).toBeFocused();
  await page.getByRole('button', { name: 'Flag for review' }).click();
  await expect(saved(page)).toBeVisible();
  await at(page, 30);
  await page.getByRole('button', { name: /^Question 3 /u }).click();
  await page.getByRole('radio', { name: 'Distance travelled' }).check();
  await page.getByRole('button', { name: 'Submit checkpoint' }).click();
  await page.getByRole('button', { name: 'Confirm submission' }).click();
  await expect(page.getByText('Checkpoint below pass threshold')).toBeVisible();
  await expect(
    page
      .getByRole('table', { name: 'By section' })
      .getByRole('cell', { name: '1 / 5', exact: true }),
  ).toBeVisible();
  const [checkpoints, attempts, evidence] = await rows(page, [
    'checkpoints',
    'attempts',
    'evidence',
  ]);
  expect(checkpoints).toMatchObject([
    { moduleId: 'DE0000.m01', percent: 20, passed: false },
  ]);
  expect(attempts).toMatchObject(
    Array.from({ length: 3 }, () => ({
      context: 'checkpoint',
      timed: true,
      difficulty: 'exam',
    })),
  );
  expect(evidence).toHaveLength(3);
});

test('exam writing and responsive data sheet pass axe and keyboard navigation', async ({
  page,
}, info) => {
  await at(page, 0);
  await page.goto(path);
  await page.getByRole('button', { name: 'Start mock exam' }).click();
  await expect(page.getByRole('timer')).toHaveText('01:00');
  await at(page, 60);
  await expect(answer(page)).toBeEnabled();
  await checkAxe(page);

  const open = page.getByRole('button', {
    name: 'Formula and data sheet',
    exact: true,
  });
  await open.focus();
  await page.keyboard.press('Enter');
  const desktop = info.project.name === 'chromium-desktop';
  const sheet = page.getByRole(desktop ? 'complementary' : 'dialog', {
    name: 'Formula and data sheet',
    exact: true,
  });
  await expect(
    sheet.getByRole('heading', { name: 'Constant acceleration' }),
  ).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'motion lesson' })).toHaveCount(
    0,
  );
  await checkAxe(page);
  await artefact(
    page,
    info,
    desktop
      ? 'Desktop 1440 × 900 formula and question'
      : 'Phone 390 × 844 formula sheet',
  );

  if (desktop) {
    await sheet.getByRole('button', { name: 'Close sheet' }).click();
  } else {
    await page.keyboard.press('Escape');
  }
  await expect(open).toBeFocused();
  await page.getByRole('button', { name: /^Question 1 /u }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: /^Question 1\./u }),
  ).toBeFocused();
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  await artefact(page, info, 'Exam reflow at 320 CSS px');
  await page.getByRole('button', { name: 'Submit exam', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm submission' }).click();
  await expect(
    page.getByRole('heading', { name: 'Results', exact: true }),
  ).toBeVisible();
  await checkAxe(page);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});
