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

test('mini-mock locks reading, times one multipart question and backs up its feedback', async ({
  page,
}, info) => {
  await at(page, 0);
  await page.goto('/exam/DE0000/seven-of-eight?mode=mini&question=q1');
  await expect(
    page.getByText('10 min reading · 25.71 min writing · 10 marks'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Start mini-mock' }).click();
  await expect(page.getByRole('timer')).toHaveText('10:00');
  await expect(answer(page)).toBeDisabled();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();
  await expect(
    page.getByRole('button', { name: /hint|reveal solution/iu }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole('navigation', { name: 'Question navigation' })
      .getByRole('button'),
  ).toHaveCount(1);
  await checkAxe(page);
  await at(page, 600);
  await expect(answer(page)).toBeEnabled();
  await expect(
    page.getByText('Target finish 25:43 into writing', { exact: true }),
  ).toHaveCount(2);
  await answer(page).fill('999');
  const unit = await page
    .getByRole('textbox', { name: 'Unit', exact: true })
    .boundingBox();
  expect(unit).not.toBeNull();
  expect((unit?.x ?? 0) + (unit?.width ?? 0)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  );
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Previous step' }).click();
  await expect(answer(page)).toHaveValue('999');
  await page.getByRole('button', { name: 'Next part' }).click();
  await expect(
    page.getByRole('heading', { name: /Question 1\. Part 2 of 2/u }),
  ).toBeFocused();
  await artefact(page, info, 'Mini-mock writing');
  await at(page, 2200);
  await expect(
    page.getByText('Time expired. Your answers were submitted automatically.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Marks lost by cause' }),
  ).toBeVisible();
  await expect(page.getByText('Method · 1.5')).toBeVisible();
  await expect(page.getByText('Time / unattempted · 8.5')).toBeVisible();
  const pacing = page.getByRole('table', {
    name: 'Time spent vs target by question',
  });
  await expect(pacing.getByRole('cell', { name: '0 / 10' })).toBeVisible();
  await expect(pacing.getByRole('cell', { name: '25 min 43 s' })).toHaveCount(
    2,
  );
  await checkAxe(page);
  const [mistakes] = await rows(page, ['mistakes']);
  expect(mistakes).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ questionId: 'q1', cause: 'method' }),
      expect.objectContaining({ questionId: 'q1', cause: 'unattempted' }),
    ]),
  );
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Results', exact: true }),
  ).toBeVisible();
  expect((await rows(page, ['mistakes']))[0]).toEqual(mistakes);
  await page
    .getByRole('navigation', { name: 'Mini-mock questions' })
    .getByRole('link', { name: /Question 2/u })
    .click();
  await expect(page).toHaveURL(/question=q2$/u);
  await expect(
    page.getByRole('button', { name: 'Start mini-mock' }),
  ).toBeVisible();
  await page.goto('/practice/DE0000');
  await expect(page.getByText(/Fix it from your mock/u)).toBeVisible();
  await page.goto('/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const file = await download;
  const { readFile } = await import('node:fs/promises');
  const backup = await readFile(await file.path(), 'utf8');
  expect(JSON.parse(backup)).toMatchObject({
    version: 4,
    tables: { mistakes },
  });
});

test('choice paper confirms and reports the first seven nominations, excluding extra answers', async ({
  page,
}, info) => {
  await at(page, 0);
  await page.goto('/exam/DE0000/seven-of-eight');
  await expect(
    page.getByText('10 min reading · 180 min writing · 70 marks'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Start mock exam' }).click();
  await expect(page.getByRole('timer')).toHaveText('10:00');
  await at(page, 600);
  const first = page
    .getByRole('region', { name: 'Step 1' })
    .getByRole('textbox', { name: 'Answer', exact: true });
  await expect(first).toBeEnabled();
  const navigation = page.getByRole('navigation', {
    name: 'Question navigation',
  });
  for (let n = 8; n >= 1; n--) {
    await navigation
      .getByRole('button', { name: new RegExp(`^Question ${String(n)} `, 'u') })
      .click();
    await page.getByRole('button', { name: 'Count this question' }).click();
    switch (n) {
      case 8:
        await answer(page).fill('99');
        break;
      case 7:
        await page
          .getByRole('checkbox', { name: 'I completed my sketch on paper' })
          .check();
        break;
      case 6:
        await page
          .getByRole('textbox', { name: 'Written answer' })
          .fill('The trace slopes downwards.');
        break;
      case 5:
        await page.getByRole('radio', { name: 'It is negative' }).check();
        break;
      case 4:
        await page.getByRole('radio', { name: 'Above the time axis' }).check();
        break;
      case 3:
        await page.getByRole('radio', { name: 'Acceleration' }).check();
        break;
      case 2:
        await page.getByRole('radio', { name: 'Metre' }).check();
        break;
      case 1:
        await first.fill('99');
        break;
    }
  }
  await expect(
    navigation.getByRole('button', {
      name: /^Question 1 Answered .*Outside current selection/u,
    }),
  ).toBeVisible();
  await checkAxe(page);
  await navigation.scrollIntoViewIfNeeded();
  await artefact(page, info, 'Choice-paper writing');
  await page.getByRole('button', { name: 'Submit exam', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Submit answers?' });
  await expect(confirm.getByText('Question 1 · Excluded')).toBeVisible();
  await expect(confirm.getByText('Question 8 · Will count')).toBeVisible();
  await confirm.getByRole('button', { name: 'Confirm submission' }).click();
  for (const n of [6, 7]) {
    await navigation
      .getByRole('button', { name: new RegExp(`^Question ${String(n)} `, 'u') })
      .click();
    await page.getByRole('button', { name: 'Record no key points' }).click();
  }
  await page.getByRole('button', { name: 'Finish marking' }).click();
  const pacing = page.getByRole('table', {
    name: 'Time spent vs target by question',
  });
  await expect(
    pacing.getByRole('row', { name: /Question 1 Excluded/u }),
  ).toBeVisible();
  await expect(
    pacing.getByRole('row', { name: /Question 8 0 \/ 10/u }),
  ).toBeVisible();
  await expect(page.getByText('0 / 70 marks', { exact: true })).toBeVisible();
  await expect(page.getByText('Misread · 10', { exact: true })).toBeVisible();
  await checkAxe(page);
});
