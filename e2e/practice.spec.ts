import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { allowStudyAhead } from './study-ahead';

import type { Page } from '@playwright/test';

const path = '/practice/DE0000.m01.l01';
const title = 'A test trolley’s accelerating run';

function step(page: Page, number: number) {
  return page.getByRole('region', {
    name: `Step ${String(number)}`,
    exact: true,
  });
}

async function rows(page: Page, table: string): Promise<unknown[]> {
  return page.evaluate(
    (name) =>
      new Promise<unknown[]>((resolve, reject) => {
        const open = indexedDB.open('diploma-mech');
        open.onerror = () => {
          reject(open.error ?? new Error('Could not open study storage.'));
        };
        open.onsuccess = () => {
          const db = open.result;
          const read = db.transaction(name).objectStore(name).getAll();
          read.onsuccess = () => {
            const result: unknown[] = read.result;
            db.close();
            resolve(result);
          };
          read.onerror = () => {
            db.close();
            reject(read.error ?? new Error('Could not read study records.'));
          };
        };
      }),
    table,
  );
}

test('marks three steps with an early misconception and two follow-through marks', async ({
  page,
  context,
}, testInfo) => {
  await page.goto(path);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const screenshot = testInfo.outputPath('practice.png');
  await page.screenshot({ path: screenshot, scale: 'css' });
  await testInfo.attach('Practice viewport', {
    path: screenshot,
    contentType: 'image/png',
  });

  const stem = page.getByText(/A trolley moving forwards/u);
  const initialStem = await stem.innerText();
  const numbers = initialStem.match(
    /at (\d+)\s*m\/s accelerates uniformly at (\d+)\s*m\/s² for (\d+)\s*s/u,
  );
  expect(numbers).not.toBeNull();
  const [, u, a, t] = numbers ?? [];
  const wrongSpeed = Number(a) * Number(t);
  const followThroughMean = (Number(u) + wrongSpeed) / 2;
  const followThroughTravel = followThroughMean * Number(t);
  expect(followThroughTravel).toBeGreaterThan(0);

  const first = step(page, 1);
  const firstAnswer = first.getByRole('textbox', {
    name: 'Answer',
    exact: true,
  });
  const firstUnit = first.getByRole('textbox', { name: 'Unit', exact: true });
  if (testInfo.project.use.hasTouch) {
    await firstAnswer.tap();
    await expect(firstAnswer).toBeFocused();
    await expect(firstAnswer).toHaveAttribute('inputmode', 'decimal');
    await firstUnit.fill('m/s');
    await first
      .getByRole('button', { name: /Insert squared unit exponent/u })
      .tap();
    await expect(firstUnit).toHaveValue('m/s²');
  }
  await firstAnswer.fill(String(wrongSpeed));
  await first
    .getByRole('combobox', { name: 'Choose a unit' })
    .selectOption('m/s');
  await first.getByRole('button', { name: 'Show hint', exact: true }).click();
  await expect(first.getByText('Nudge.')).toBeVisible();
  await expect(page.getByText('Saved on this device.')).toBeVisible();

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(firstAnswer).toHaveValue(String(wrongSpeed));
  await expect(firstUnit).toHaveValue('m/s');
  await expect(first.getByText('Nudge.')).toBeVisible();

  const second = step(page, 2);
  await second
    .getByRole('textbox', { name: 'Answer', exact: true })
    .fill(String(followThroughMean));
  await second
    .getByRole('combobox', { name: 'Choose a unit' })
    .selectOption('m/s');
  await second.getByRole('button', { name: 'Show hint', exact: true }).click();
  const third = step(page, 3);
  for (const hint of ['Show hint', 'Show next hint', 'Show next hint']) {
    await third.getByRole('button', { name: hint, exact: true }).click();
  }
  await third
    .getByRole('button', { name: /Reveal solution for this step/u })
    .click();
  await expect(
    third.getByText('Worked solution', { exact: true }),
  ).toBeVisible();
  await third
    .getByRole('textbox', { name: 'Answer', exact: true })
    .fill(String(followThroughTravel));
  await third
    .getByRole('combobox', { name: 'Choose a unit' })
    .selectOption('m');
  await page.getByRole('button', { name: 'Check answers' }).click();

  await expect(page.getByRole('heading', { name: 'Results' })).toBeFocused();
  await expect(page.getByText('2 / 3 marks')).toBeVisible();
  await expect(first.getByText(/Add the starting speed/u)).toBeVisible();
  await expect(second.getByText(/Follow-through marks/u)).toBeVisible();
  await expect(third.getByText(/Follow-through marks/u)).toBeVisible();
  await second.getByText('View worked solution').click();
  await expect(
    second.getByText('Worked solution', { exact: true }),
  ).toBeVisible();

  expect(await rows(page, 'attempts')).toEqual([
    expect.objectContaining({
      seed: 2026,
      context: 'practice',
      responses: [
        expect.objectContaining({
          stepId: 'final',
          raw: `${String(wrongSpeed)} m/s`,
          usedHints: 1,
        }),
        expect.objectContaining({
          stepId: 'mean',
          usedHints: 1,
          revealed: false,
        }),
        expect.objectContaining({
          stepId: 'travel',
          usedHints: 3,
          revealed: true,
        }),
      ],
    }),
  ]);
  expect(await rows(page, 'evidence')).toEqual([
    expect.objectContaining({
      masteryCredit: 0.8 / 3,
      scoreFraction: 2 / 3,
    }),
  ]);
  await page.reload();
  await expect(page.getByText('2 / 3 marks')).toBeVisible();
  await page.getByRole('button', { name: 'Try a similar one' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeFocused();
  await expect(firstAnswer).toBeEmpty();
  expect(await rows(page, 'drafts')).toEqual([
    expect.objectContaining({ text: expect.stringContaining('"seed":2027') }),
  ]);
  await page.goto('/practice/weak-spots');
  await expect(
    page.getByRole('button', { name: 'Check answers' }),
  ).toBeVisible();
});

test('operates the scientific calculator by keyboard and touch and passes axe', async ({
  page,
}, testInfo) => {
  await page.goto(path);
  const open = page.getByRole('button', { name: 'Calculator', exact: true });
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Scientific calculator' });
  const expression = dialog.getByRole('textbox', { name: 'Expression' });
  const output = dialog.getByLabel('Calculator result');
  await expression.fill('sin(30)');
  await expression.press('Enter');
  await expect(output).toHaveText('0.5');
  await dialog.getByRole('button', { name: /Store answer in memory/u }).click();
  await expression.fill('2.5EXP3 + ANS - M');
  await expression.press('Enter');
  await expect(output).toHaveText('2500');
  if (testInfo.project.use.hasTouch) {
    await dialog.getByRole('button', { name: '7', exact: true }).tap();
    await dialog.getByRole('button', { name: /Calculate$/u }).tap();
    await expect(output).toHaveText('7');
  }
  await dialog
    .getByRole('combobox', { name: 'Display', exact: true })
    .selectOption('engineering');
  await dialog.getByText('Calculation history', { exact: true }).click();
  await dialog
    .getByRole('button', {
      name: 'Use result of 2.5EXP3 + ANS - M',
      exact: true,
    })
    .click();
  await expression.press('Enter');
  await expect(output).toHaveText('2.5 × 10³');
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await dialog.evaluate((element) => element.scrollWidth),
  ).toBeLessThanOrEqual(
    await dialog.evaluate((element) => element.clientWidth),
  );
  const axe = await new AxeBuilder({ page })
    .withTags([
      'wcag2a',
      'wcag2aa',
      'wcag21a',
      'wcag21aa',
      'wcag22a',
      'wcag22aa',
    ])
    .analyze();
  expect(axe.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
});

test('persists a show-me rung as Reveal and gives the step zero mastery evidence', async ({
  page,
}) => {
  await allowStudyAhead(page);
  await page.goto(
    '/practice/DE4101.m04.l04?template=DE4101.m04.t.fixed-pulley-tension',
  );
  const card = step(page, 1);
  const stem = await page
    .getByText(/^An ideal fixed pulley redirects/u)
    .innerText();
  const weight = /weight is (\d+) N/u.exec(stem)?.[1];
  expect(weight).toBeDefined();
  await card.getByRole('button', { name: 'Show hint', exact: true }).click();
  await card
    .getByRole('button', { name: 'Show next hint', exact: true })
    .click();
  await expect(
    card.getByText('The single supporting strand carries the whole load.'),
  ).toHaveCount(0);
  await card
    .getByRole('button', { name: /Reveal solution for this step/u })
    .click();
  await expect(
    card.getByText(/The single supporting strand carries/u),
  ).toBeVisible();
  await page.reload();
  await expect(
    card.getByText(/The single supporting strand carries/u),
  ).toBeVisible();
  await card
    .getByRole('textbox', { name: 'Answer', exact: true })
    .fill(weight ?? '');
  await card.getByRole('combobox', { name: 'Choose a unit' }).selectOption('N');
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();
  expect(await rows(page, 'attempts')).toEqual([
    expect.objectContaining({
      responses: [expect.objectContaining({ usedHints: 2, revealed: true })],
    }),
  ]);
  expect(await rows(page, 'evidence')).toEqual([
    expect.objectContaining({ masteryCredit: 0, scoreFraction: 1 }),
  ]);
});
