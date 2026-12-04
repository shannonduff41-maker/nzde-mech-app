import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const subjects = [
  'Engineering Mathematics 1',
  'Engineering Science',
  'Statics and Dynamics',
  'Thermodynamics and Heat Transfer',
  'Engineering Materials',
  'Fluid Mechanics',
  'Strength of Materials',
  'Electrical Principles',
  'Mechanics of Machines',
  'Applied Thermodynamics',
];

test('skip setup and edit the local study profile later', async ({ page }) => {
  await page.goto('/');
  const setup = page.getByRole('link', { name: 'Set up your study profile' });
  await setup.click();
  await expect(page.getByLabel('Daily review cap')).toHaveValue('30');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page).toHaveURL('/');
  await page.reload();
  await expect(setup).toHaveCount(0);

  await page.goto('/settings');
  await page.getByLabel('Name', { exact: true }).fill('Shannon');
  await page.getByLabel('Daily review cap').fill('0');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Study profile saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Daily review cap')).toHaveValue('0');
  await page.goto('/');
  await expect(page.getByText('Kia ora, Shannon.')).toBeVisible();
});

test('reports completed lessons for ten subjects and retains progress offline', async ({
  page,
  context,
}, testInfo) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Set up your study profile' }).click();
  await page.getByText('Prior study', { exact: true }).click();
  await page
    .getByRole('checkbox', { name: 'Engineering Mathematics 1' })
    .check();
  await page.getByRole('button', { name: 'Save and continue' }).click();

  const region = page.getByRole('region', { name: 'Study progress' });
  const overall = region.getByRole('progressbar', {
    name: 'Overall lesson progress',
  });
  const science = region.getByRole('progressbar', {
    name: 'Engineering Science lesson progress',
  });
  await expect(region.getByRole('listitem')).toHaveCount(10);
  for (const [index, subject] of subjects.entries()) {
    await expect(
      region
        .getByRole('listitem')
        .nth(index)
        .getByRole('link', { name: subject }),
    ).toBeVisible();
  }
  await expect(overall).toHaveAttribute('value', '0');
  await expect(
    region.getByRole('progressbar', {
      name: 'Engineering Mathematics 1 lesson progress',
    }),
  ).toHaveAttribute('value', '0');

  const current = page.getByRole('region', { name: 'Current subject' });
  await expect(
    current.getByRole('heading', { name: 'Engineering Science' }),
  ).toBeVisible();
  await current.getByRole('link', { name: /Next lesson/u }).click();
  await page.getByRole('button', { name: 'Mark lesson complete' }).click();
  await expect(
    page.getByText('Lesson complete', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Home' })
    .click();
  await expect(overall).toHaveAttribute('value', '1');
  await expect(science).toHaveAttribute('value', '1');
  expect(await overall.getAttribute('max')).toBe(
    await science.getAttribute('max'),
  );
  await expect(region.getByText(/1 of \d+ lessons/u)).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText(
    /\b(?:credits?|programme|due date|countdown)\b/iu,
  );
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations,
  ).toEqual([]);

  const screenshot = testInfo.outputPath('dashboard.png');
  await page.evaluate(() => document.fonts.ready);
  if (testInfo.project.use.hasTouch) {
    await region
      .getByRole('heading', { name: 'Study progress' })
      .evaluate((heading) => {
        heading.scrollIntoView({ block: 'start' });
      });
  }
  await page.screenshot({ path: screenshot, scale: 'css' });
  await testInfo.attach('Study progress dashboard', {
    path: screenshot,
    contentType: 'image/png',
  });

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(science).toHaveAttribute('value', '1');
  await page.getByRole('link', { name: 'Quick 5' }).click();
  await expect(page).toHaveURL('/practice/DE4101.m01?mode=quick');
  await expect(
    page.getByRole('heading', { name: 'Quick 5', exact: true }),
  ).toBeVisible();
});
