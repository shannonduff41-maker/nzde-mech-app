import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { allowStudyAhead } from './study-ahead';

import type { Page } from '@playwright/test';

const modulePath = '/p/DE4101/m/m09';
const lessons: [string, string][] = [
  ['l01', 'From power station to plug'],
  ['l02', 'Why high voltage and AC?'],
  ['l03', 'Earthing and the MEN system'],
  ['l04', 'Fuses, MCBs and RCDs'],
  ['l05', 'Safe isolation and common faults'],
];

async function axe(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations).toEqual([]);
}

test('changes voltage and follows a simulated MEN fault', async ({
  page,
}, info) => {
  await allowStudyAhead(page);
  await page.goto(`${modulePath}/l/l02`);
  await page.getByRole('figure').scrollIntoViewIfNeeded();

  const voltage = page.getByRole('slider', { name: 'Transmission voltage' });
  await expect(voltage).toHaveAttribute('aria-valuetext', '110 kilovolts');
  await expect(
    page.getByRole('img', { name: 'From generator to consumer' }),
  ).toBeVisible();
  await page.getByText('Show data table', { exact: true }).press('Enter');
  const table = page.getByRole('table', {
    name: 'Line losses at 22 MW and 4 Ω',
  });
  await expect(
    table.getByRole('row', { name: 'Reference 55 400 640' }),
  ).toBeVisible();
  await expect(
    table.getByRole('row', { name: 'Selected 110 200 160' }),
  ).toBeVisible();

  if (info.project.use.hasTouch) {
    const slider = await voltage.boundingBox();
    if (!slider) throw new Error('The voltage slider is missing.');
    await page.touchscreen.tap(
      slider.x + slider.width - 12,
      slider.y + slider.height / 2,
    );
  } else {
    await voltage.press('End');
  }
  await expect(voltage).toHaveAttribute('aria-valuetext', '220 kilovolts');
  await expect(
    table.getByRole('row', { name: 'Selected 220 100 40' }),
  ).toBeVisible();
  await axe(page);
  await page.evaluate(() => document.fonts.ready);
  await voltage.evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
  });
  await info.attach('Transmission loss slider and comparison', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });

  await page.goto(`${modulePath}/l/l03`);
  await page.getByRole('figure').scrollIntoViewIfNeeded();
  const fault = page.getByRole('checkbox', {
    name: 'Show active-to-case fault',
  });
  await expect(fault).not.toBeChecked();
  if (info.project.use.hasTouch) await fault.tap();
  else await fault.press('Space');
  await expect(fault).toBeChecked();
  const men = page.getByRole('img', {
    name: 'New Zealand multiple-earthed neutral (MEN)',
  });
  await expect(men).toHaveAccessibleDescription(
    /Current returns mainly via the protective conductor/u,
  );
  await page.getByText('Show data table', { exact: true }).click();
  await expect(
    page.getByRole('table', { name: 'With a case fault' }),
  ).toBeVisible();
  await axe(page);
  await page.evaluate(() => document.fonts.ready);
  await fault.evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
  });
  await info.attach('MEN fault and return path', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
});

test('opens every grid lesson and the checkpoint offline with reflow and axe coverage', async ({
  page,
  context,
}) => {
  const external: string[] = [];
  await allowStudyAhead(page);
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  const origin = new URL(page.url()).origin;
  context.on('request', (request) => {
    if (new URL(request.url()).origin !== origin) external.push(request.url());
  });
  await context.setOffline(true);
  await page.setViewportSize({ width: 320, height: 844 });
  for (const [id, name] of lessons) {
    await page.goto(`${modulePath}/l/${id}`);
    await expect(
      page.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Further reading' }),
    ).toBeVisible();
    if (id === 'l01')
      await expect(page.getByText(/20 August 2026.*88\.5%/u)).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(320);
    await axe(page);
  }
  await page.goto('/checkpoint/DE4101.m09');
  await page.getByRole('button', { name: 'Start checkpoint' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^1[23]:[0-5]\d$/u);
  await expect(
    page.getByRole('button', { name: /^Question 6 /u }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /hint|reveal solution/iu }),
  ).toHaveCount(0);
  await axe(page);
  expect(external).toEqual([]);
});
