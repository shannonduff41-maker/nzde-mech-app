import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { routes } from './routes';

// These fresh contexts exercise the route and its assets directly from the preview.
test.use({ serviceWorkers: 'block' });

const themes = ['light', 'high-contrast', 'e-ink'];
const wcagTags = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22a',
  'wcag22aa',
];

for (const theme of themes) {
  for (const { path, heading } of routes) {
    test(`${theme} axe and 320 px reflow on ${path}`, async ({ page }) => {
      await page.addInitScript((value) => {
        localStorage.setItem('diploma-mech.theme', value);
      }, theme);
      const requestUrls: string[] = [];
      const failedUrls: string[] = [];
      const pageErrors: string[] = [];
      page.on('request', (request) => requestUrls.push(request.url()));
      page.on('response', (response) => {
        if (response.status() >= 400) failedUrls.push(response.url());
      });
      page.on('pageerror', (error) => pageErrors.push(error.message));

      const response = await page.goto(path);
      expect(response?.ok()).toBe(true);
      await expect(page).toHaveTitle(
        path === '/' ? 'Diploma Mech' : `${heading} | Diploma Mech`,
      );
      await expect(
        page
          .getByRole('main')
          .getByRole('heading', { level: 1, name: heading, exact: true }),
      ).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

      const axe = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
      expect(axe.violations).toEqual([]);

      await page.setViewportSize({ width: 320, height: 720 });
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(320);
      const content = await page.getByRole('main').evaluate((element) => {
        const container = element.parentElement;
        if (!container) throw new Error('Main content must have a container.');
        return {
          width: container.clientWidth,
          scrollWidth: container.scrollWidth,
        };
      });
      expect(content.scrollWidth).toBeLessThanOrEqual(content.width);
      await expect(
        page.getByRole('navigation', { name: 'Primary' }),
      ).toBeInViewport();

      const origin = new URL(page.url()).origin;
      expect(
        requestUrls.filter((url) => new URL(url).origin !== origin),
      ).toEqual([]);
      expect(failedUrls).toEqual([]);
      expect(pageErrors).toEqual([]);
    });
  }

  test(`${theme} axe on expanded components and an open dialog`, async ({
    page,
  }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('diploma-mech.theme', value);
    }, theme);
    await page.goto('/dev/components');
    await page.getByText('Study details', { exact: true }).click();
    await page.getByRole('tab', { name: 'Review' }).click();
    await page.getByRole('button', { name: 'Check queue' }).click();
    await expect(page.getByText('Review queue checked.')).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).withTags(wcagTags).analyze()).violations,
    ).toEqual([]);

    await page.getByRole('button', { name: 'Open sample dialog' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Sample dialog' }),
    ).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).withTags(wcagTags).analyze()).violations,
    ).toEqual([]);
  });
}
