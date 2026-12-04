import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const lesson = '/p/DE0000/m/m01/l/l01';
const modulePath = '/p/DE0000/m/m01';
const videoId = 'ClCSbLcKDyE';
const videoTitle = /Kinematic quantities: Accumulations of change/u;
const railTitle = 'Interpret a speed–time graph';
const title = 'Read acceleration in engineering notation';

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

test('loads the privacy-enhanced video on demand and saves it offline with the OCW links visible', async ({
  page,
  context,
}, testInfo) => {
  const requests: string[] = [];
  await context.route(
    /^https:\/\/(?:[^/]+\.)?(?:youtube(?:-nocookie)?\.com|ytimg\.com|googlevideo\.com|ocw\.mit\.edu)\//u,
    async (route) => {
      requests.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><title>Video test player</title><main>Video test player</main></html>',
      });
    },
  );
  await page.goto(lesson);
  // The first visit precaches the programme. Wait for offline control before testing it.
  await page.evaluate(async () => {
    const worker = navigator.serviceWorker;
    await worker.ready;
    if (!worker.controller)
      await new Promise<void>((resolve) => {
        worker.addEventListener(
          'controllerchange',
          () => {
            resolve();
          },
          { once: true },
        );
      });
  });
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');

  const facade = page.getByRole('region', { name: videoTitle });
  const load = facade.getByRole('button', { name: 'Load YouTube video' });
  await expect(load).toBeVisible();
  await load.scrollIntoViewIfNeeded();
  await expect(facade.locator('iframe')).toHaveCount(0);
  const resource = page.getByRole('link', {
    name: /Chapter 4.*MIT OpenCourseWare.*new tab/u,
  });
  await expect(resource).toHaveAttribute('target', '_blank');
  await expect(resource).toHaveAttribute('rel', /noopener/u);
  await expect(page.getByText('Extension', { exact: true })).toBeVisible();
  await axe(page);
  expect(requests).toEqual([]);
  await testInfo.attach('Video facade', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });

  await load.focus();
  await page.keyboard.press('Enter');
  const iframe = facade.locator('iframe');
  const embed = `https://www.youtube-nocookie.com/embed/${videoId}`;
  await expect(iframe).toHaveAttribute('src', embed);
  await expect(iframe).toHaveAttribute('title', videoTitle);
  await expect(iframe).toHaveAttribute('loading', 'lazy');
  await expect.poll(() => requests).toEqual([embed]);
  await expect(iframe.contentFrame().getByRole('main')).toContainText(
    'Video test player',
  );
  const box = await iframe.boundingBox();
  expect(box).not.toBeNull();
  if (!box) throw new Error('The video player must be visible.');
  expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
  expect(box.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);

  await context.setOffline(true);
  await page.reload();
  await expect(
    facade.getByRole('link', { name: /Watch later/u }),
  ).toHaveAttribute('href', `https://www.youtube.com/watch?v=${videoId}`);
  await expect(
    page.getByText('These links need an internet connection.'),
  ).toBeVisible();
  await facade.getByRole('button', { name: 'Save to Watch later' }).click();
  await expect(
    facade.getByRole('button', { name: 'Saved to Watch later' }),
  ).toBeDisabled();
  await expect(facade.locator('iframe')).toHaveCount(0);
  expect(requests).toEqual([embed]);
  await axe(page);
  await page.goto('/settings');
  await expect(
    page
      .getByRole('region', { name: 'Watch later' })
      .getByRole('link', { name: videoTitle }),
  ).toBeVisible();
});

test('keeps the rail preference across reloads and filters practice, review and Quick 5', async ({
  page,
}, testInfo) => {
  async function setRail(checked: boolean) {
    await page.goto('/settings');
    const preference = page.getByRole('checkbox', {
      name: 'Show rail-context problems',
    });
    await expect(preference).toBeChecked({ checked: !checked });
    if (testInfo.project.use.hasTouch) await preference.tap();
    else await preference.click();
    await expect(preference).toBeChecked({ checked });
    await expect(page.getByText('Study settings saved.')).toBeVisible();
    await page.reload();
    await expect(preference).toBeChecked({ checked });
    await axe(page);
  }

  await page.goto('/settings');
  await expect(
    page.getByRole('checkbox', { name: 'Show rail-context problems' }),
  ).toBeChecked();
  await page.goto(lesson);
  await page.getByRole('button', { name: 'Mark lesson complete' }).click();
  await expect(
    page.getByText('Lesson complete', { exact: true }),
  ).toBeVisible();
  await page.goto('/review');
  await expect(page.getByText('4 cards ready today')).toBeVisible();
  await setRail(false);
  await testInfo.attach('Rail preference', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page.goto('/review');
  await expect(page.getByText('3 cards ready today')).toBeVisible();

  await page.goto('/practice/DE0000.m01.l01');
  const next = page.getByRole('button', { name: 'Next question' });
  for (const name of [
    'A test trolley’s accelerating run',
    'Speed and distance of a test trolley',
    title,
  ]) {
    await expect(
      page.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Check answers' }).click();
    await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();
    if (name !== title) await next.click();
  }
  await expect(next).toHaveCount(0);

  await page.goto(modulePath);
  await page.getByRole('link', { name: 'Quick 5' }).click();
  await expect(
    page.getByRole('heading', { name: 'Quick 5', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByText('Quick 5 complete.')).toBeVisible();
  await expect(
    page.getByText('Worked solution', { exact: true }),
  ).toBeVisible();
  await expect(next).toHaveCount(0);
  await axe(page);

  await setRail(true);
  await page.goto('/practice/DE0000.m01?mode=quick');
  await expect(
    page.getByRole('heading', { name: 'Quick 5', exact: true }),
  ).toBeVisible();
  const rail = page.getByRole('heading', { name: railTitle });
  if (await page.getByRole('heading', { name: title }).isVisible()) {
    const mark = page.getByRole('button', { name: 'Check answers' });
    if (await mark.isVisible()) await mark.click();
    await next.click();
  }
  await expect(rail).toBeVisible();
});

test('shows calculator keystrokes only as part of revealed worked steps', async ({
  page,
}, testInfo) => {
  await page.goto(lesson);
  const example = page.getByRole('region', { name: 'Worked example' });
  const summary = example.getByText('On your fx-991ES PLUS');
  await expect(summary).toHaveCount(0);
  await example.getByRole('button', { name: 'Reveal step 1' }).click();
  const detail = summary.locator('..');
  await expect(detail).toHaveJSProperty('open', !testInfo.project.use.isMobile);
  if (testInfo.project.use.isMobile) await summary.click();
  await expect(detail.getByText('STO', { exact: true })).toBeVisible();
  const keys = await detail.locator('ol kbd').allTextContents();
  expect(keys.slice(-3)).toEqual(['SHIFT', 'STO', 'A']);
  await axe(page);
});
