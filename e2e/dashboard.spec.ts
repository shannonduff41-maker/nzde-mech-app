import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const date = new Date('2026-11-28T01:00:00.000Z');
const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function openSetup(page: Page) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Set up your study plan' }).click();
  await expect(
    page.getByRole('heading', { name: 'Set up your study plan' }),
  ).toBeVisible();
}

test('onboarding can be skipped and the profile edited later in Settings', async ({
  page,
}) => {
  await page.clock.setFixedTime(date);
  await openSetup(page);
  await expect(
    page.getByLabel('Planned start (optional)', { exact: true }),
  ).toHaveValue('2026-07-01');
  await expect(page.getByLabel('Planned finish (optional)')).toHaveValue(
    '2029-12-31',
  );
  await expect(page.getByLabel('Planned finish (optional)')).toHaveJSProperty(
    'required',
    false,
  );
  await expect(page.getByLabel('Daily review cap')).toHaveValue('30');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page).toHaveURL('/');
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Diploma Mech', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Set up your study plan' }),
  ).toHaveCount(0);
  const studyPlan = page.getByRole('region', { name: 'Study plan' });
  await expect(studyPlan).toContainText('0% of programme credits complete');
  await expect(studyPlan.getByText('h/week')).toHaveCount(0);

  await page.getByRole('link', { name: 'Edit study plan' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Shannon');
  await page
    .getByLabel('Planned start (optional)', { exact: true })
    .fill('2027-01-01');
  await page.getByLabel('Planned finish (optional)').fill('2026-12-31');
  await page.getByLabel('Daily review cap').fill('0');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(
    page.getByText('Choose a planned end on or after the planned start.'),
  ).toBeVisible();
  await page.getByLabel('Planned finish (optional)').fill('2030-12-31');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Study profile saved.')).toBeVisible();
  await page
    .getByRole('checkbox', { name: 'DE4102 Engineering Mathematics 1' })
    .click();
  await expect(page.getByText('Study settings saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Shannon');
  await expect(
    page.getByLabel('Planned start (optional)', { exact: true }),
  ).toHaveValue('2027-01-01');
  await expect(page.getByLabel('Planned finish (optional)')).toHaveValue(
    '2030-12-31',
  );
  await expect(page.getByLabel('Daily review cap')).toHaveValue('0');
  await expect(
    page.getByRole('checkbox', { name: 'DE4102 Engineering Mathematics 1' }),
  ).toBeChecked();
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Home' })
    .click();
  await expect(page.getByText('Kia ora, Shannon.')).toBeVisible();
  await expect(page.getByText('15 of 240 credits')).toBeVisible();
  await expect(studyPlan).toContainText('6% of programme credits complete');
  const pace = studyPlan.getByText('About 11.5 h/week at your chosen pace');
  await expect(pace).toBeVisible();
  const dashboard = page.getByRole('main');
  async function expectNeutralDashboard() {
    await expect(dashboard.locator('time')).toHaveCount(0);
    await expect(dashboard).not.toContainText(
      /planned (?:finish|end)|2030-12-31|31 December 2030|\b(?:days?|weeks?) left\b|\b(?:remaining|behind|overdue|late|deadline|countdown)\b|ahead of schedule|on track|due date/iu,
    );
  }
  await expectNeutralDashboard();

  // A saved finish is never displayed, even after that date.
  await page.clock.setFixedTime(new Date('2031-01-01T01:00:00.000Z'));
  await page.reload();
  await expect(pace).toBeVisible();
  await expectNeutralDashboard();

  await page.getByRole('link', { name: 'Edit study plan' }).click();
  const finish = page.getByLabel('Planned finish (optional)');
  await page.getByRole('button', { name: 'Clear planned finish' }).click();
  await expect(finish).toHaveValue('');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Study profile saved.')).toBeVisible();
  await page.reload();
  await expect(finish).toHaveValue('');
  await expect(
    page.getByLabel('Planned start (optional)', { exact: true }),
  ).toHaveValue('2027-01-01');
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Home' })
    .click();
  await expect(studyPlan).toContainText('6% of programme credits complete');
  await expect(studyPlan.getByText('h/week')).toHaveCount(0);
});

test('seeded dashboard shows ordered credit tiles, mastery evidence text and the next actions', async ({
  page,
  context,
}, testInfo) => {
  await page.clock.setFixedTime(date);
  await openSetup(page);
  await page.getByLabel('Name', { exact: true }).fill('Shannon');
  await page.getByLabel('Daily review cap').fill('2');
  await page.getByRole('button', { name: 'Clear planned finish' }).click();
  await page.getByText('Official results', { exact: true }).click();
  await page
    .getByRole('checkbox', { name: 'DE4102 Engineering Mathematics 1' })
    .check();
  await page.getByRole('button', { name: 'Save and continue' }).click();
  await expect(page).toHaveURL('/');

  const current = page.getByRole('region', { name: 'Current paper' });
  await expect(
    current.getByRole('heading', { name: 'Technical Literacy' }),
  ).toBeVisible();
  await current.getByRole('link', { name: /Next lesson/u }).click();
  await page.getByRole('button', { name: 'Mark lesson complete' }).click();
  await expect(
    page.getByText('Lesson complete', { exact: true }),
  ).toBeVisible();

  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('diploma-mech');
      open.onsuccess = () => {
        resolve(open.result);
      };
      open.onerror = () => {
        reject(open.error ?? new Error('Study database failed to open.'));
      };
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['attempts', 'evidence'], 'readwrite');
        const at = new Date().toISOString();
        const uid = crypto.randomUUID();
        const templateId = 'DE4103.m01.t.which-source-mcq';
        const skillId = 'DE4103.LO1.s01';
        const loId = 'DE4103.LO1';
        const misconceptionId = 'vendor-source-is-neutral';
        tx.objectStore('attempts').add({
          uid,
          at,
          templateId,
          skillId,
          loId,
          seed: 2026,
          contentVersion: 'fixture',
          difficulty: 'core',
          context: 'practice',
          masteryCredit: 0,
          timed: false,
          responses: [],
          mark: {
            awarded: 0,
            max: 1,
            durationMs: 60_000,
            steps: [
              {
                stepId: 'source',
                awarded: 0,
                max: 1,
                outcome: 'misconception',
                misconceptionId,
                feedback: [],
              },
            ],
          },
        });
        tx.objectStore('evidence').add({
          uid: `${uid}:${skillId}`,
          attemptUid: uid,
          at,
          templateId,
          skillId,
          loId,
          difficulty: 'core',
          scoreFraction: 0,
          masteryCredit: 0,
          timed: false,
          unaidedCorrect: false,
        });
        tx.oncomplete = () => {
          resolve();
        };
        tx.onabort = () => {
          reject(tx.error ?? new Error('Study progress could not be seeded.'));
        };
      });
    } finally {
      db.close();
    }
  });

  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Home' })
    .click();
  const tracker = page.getByRole('region', { name: 'Credit tracker' });
  await expect(tracker.getByText('15 of 240 credits')).toBeVisible();
  const tiles = tracker.getByRole('listitem');
  await expect(tiles).toHaveCount(16);
  const codes = await tiles.evaluateAll((rows) =>
    rows.map((row) => row.textContent.match(/^DE\d{4}/u)?.[0]),
  );
  expect(codes).toEqual([
    'DE4102',
    'DE4103',
    'DE4101',
    'DE3301',
    'DE4301',
    'DE5305',
    'DE5301',
    'DE5306',
    'DE6301',
    'DE5302',
    'DE6310',
    'DE5304',
    'DE6302',
    'DE6309',
    'DE6101',
    'DE6102',
  ]);
  await expect(tiles.nth(0)).toContainText('Passed officially');
  await expect(tiles.nth(0)).toContainText('15/15 credits');
  await expect(tiles.nth(1)).toContainText('In progress');
  await expect(tiles.nth(2)).toContainText('Available');
  await expect(tiles.nth(4)).toContainText('Locked');

  const heatmap = page.getByRole('region', { name: 'Learning outcomes' });
  await expect(heatmap.getByRole('listitem').first()).toContainText(
    /LO1.*In progress/u,
  );
  await expect(heatmap.getByText('No evidence yet').first()).toBeVisible();
  expect(
    await heatmap
      .getByRole('listitem')
      .nth(0)
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toEqual(
    await heatmap
      .getByRole('listitem')
      .nth(1)
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  expect(
    (await new AxeBuilder({ page }).withTags(wcag).analyze()).violations,
  ).toEqual([]);

  const quick = page.getByRole('link', { name: 'Quick 5' });
  const reviews = page.getByRole('link', { name: /2 cards ready/u });
  await expect(quick).toBeInViewport({ ratio: 1 });
  await expect(reviews).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByText(/supplier’s comparison as independent evidence/u),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /^Fix it/u })).toHaveAttribute(
    'href',
    '/p/DE4103/m/m01/l/l03',
  );
  await expect(page.getByText('1 day in a row')).toBeVisible();

  const screenshot = testInfo.outputPath('dashboard.png');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: screenshot, scale: 'css' });
  await testInfo.attach('Seeded dashboard', {
    path: screenshot,
    contentType: 'image/png',
  });

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(reviews).toBeVisible();
  await quick.click();
  await expect(page).toHaveURL(/\/practice\/DE4103\.m01\?mode=quick$/u);
  await expect(
    page.getByRole('heading', { name: 'Quick 5', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Check answers' }),
  ).toBeVisible();
});
