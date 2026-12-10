import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { allowStudyAhead } from './study-ahead';

import type { Locator, Page } from '@playwright/test';

const modulePath = '/p/DE4101/m/m10';
const lessons = [
  'Temperature and heat',
  'Specific heat capacity',
  'Latent heat and heating curves',
  'Method of mixtures',
  'Conduction, convection and radiation',
  'Thermal expansion',
  'Humidity of air',
];

async function axe(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations).toEqual([]);
}

async function selectMaximum(page: Page, slider: Locator, touch: boolean) {
  await slider.scrollIntoViewIfNeeded();
  if (touch) {
    const bounds = await slider.boundingBox();
    if (!bounds) throw new Error('The slider is missing.');
    await page.touchscreen.tap(
      bounds.x + bounds.width - 7,
      bounds.y + bounds.height / 2,
    );
  } else {
    await slider.press('End');
  }
}

test('adjusts the heating and conduction plots with synced tables', async ({
  page,
}, info) => {
  await allowStudyAhead(page);
  const touch = info.project.use.hasTouch ?? false;
  await page.goto(`${modulePath}/l/l03`);
  const heating = page.getByRole('img', { name: 'Heating curve of water' });
  await page.getByRole('figure').scrollIntoViewIfNeeded();
  await expect(heating).toBeVisible();
  const power = page.getByRole('slider', { name: 'Heater power' });
  await expect(power).toHaveAttribute('aria-valuetext', '1 kilowatt');
  await page.getByText('Show data table', { exact: true }).press('Enter');
  const stages = page.getByRole('table', { name: 'Heating stages' });
  await expect(
    stages.getByRole('row', { name: 'Steam 110 3050 50.8' }),
  ).toBeVisible();
  await selectMaximum(page, power, touch);
  await expect(power).toHaveAttribute('aria-valuetext', '2 kilowatts');
  await expect(
    stages.getByRole('row', { name: 'Steam 110 3050 25.4' }),
  ).toBeVisible();
  await expect(heating).toHaveAccessibleDescription(/25.4 minutes/u);
  await axe(page);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('figure').evaluate((element) => {
    window.scrollBy(0, element.getBoundingClientRect().top - 76);
  });
  await info.attach('Heating curve and live stage data', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });

  await page.goto(`${modulePath}/l/l05`);
  await page.getByRole('figure').scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('img', { name: 'Steady conduction through a layered wall' }),
  ).toBeVisible();
  const thickness = page.getByRole('slider', { name: 'Insulation thickness' });
  const conductivity = page.getByRole('slider', {
    name: 'Insulation conductivity',
  });
  await page.getByText('Show data table', { exact: true }).click();
  const layers = page.getByRole('table', { name: 'Wall layers' });
  await expect(
    layers.getByRole('row', { name: 'Insulation 50 0.05 8' }),
  ).toBeVisible();
  await expect(page.getByText('28 W', { exact: true })).toBeVisible();
  await selectMaximum(page, thickness, touch);
  await expect(
    layers.getByRole('row', { name: 'Insulation 100 0.05 8' }),
  ).toBeVisible();
  await expect(page.getByText('14.9 W', { exact: true })).toBeVisible();
  await selectMaximum(page, conductivity, touch);
  await expect(
    layers.getByRole('row', { name: 'Insulation 100 0.1 8' }),
  ).toBeVisible();
  await expect(page.getByText('28 W', { exact: true })).toBeVisible();
  await axe(page);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('figure').evaluate((element) => {
    window.scrollBy(0, element.getBoundingClientRect().top - 76);
  });
  await info.attach('Layered wall sliders and face temperatures', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
});

test('loads every thermal lesson, reference data and checkpoint offline at 320 px', async ({
  page,
  context,
}) => {
  await allowStudyAhead(page);
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  const origin = new URL(page.url()).origin;
  const external: string[] = [];
  context.on('request', (request) => {
    if (new URL(request.url()).origin !== origin) external.push(request.url());
  });
  await context.setOffline(true);
  await page.setViewportSize({ width: 320, height: 844 });
  for (const [index, name] of lessons.entries()) {
    await page.goto(`${modulePath}/l/l0${String(index + 1)}`);
    await expect(
      page.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Further reading' }),
    ).toBeVisible();
    if (name === 'Humidity of air') {
      await page
        .getByText('Water saturation-pressure table', { exact: true })
        .click();
      await expect(
        page
          .getByRole('table', { name: /NISTIR 5078.*as at 10 December 2026/u })
          .getByRole('row', { name: '25 3.1699' }),
      ).toBeVisible();
      await page.getByText('Wet- and dry-bulb table', { exact: true }).click();
      await expect(
        page
          .getByRole('table', { name: /Relative humidity at 30 °C/u })
          .getByRole('row', { name: '20 39' }),
      ).toBeVisible();
    }
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(320);
    await axe(page);
  }
  await page.goto('/checkpoint/DE4101.m10');
  await page.getByRole('button', { name: 'Start checkpoint' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^1[78]:[0-5]\d$/u);
  await page.getByRole('button', { name: /^Question 6 /u }).click();
  await expect(
    page.getByRole('table', {
      name: /Water saturation pressure over liquid water/u,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /hint|reveal solution/iu }),
  ).toHaveCount(0);
  await axe(page);
  expect(external).toEqual([]);
});
