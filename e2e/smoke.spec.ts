import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { routes } from './routes';

for (const route of routes) {
  test(`hello route renders and passes axe (${route})`, async ({
    page,
  }, testInfo) => {
    const requestUrls: string[] = [];
    const failedUrls: string[] = [];
    page.on('request', (request) => {
      requestUrls.push(request.url());
    });
    page.on('response', (pageResponse) => {
      if (pageResponse.status() >= 400) failedUrls.push(pageResponse.url());
    });

    const response = await page.goto(route);

    expect(response?.ok()).toBe(true);
    await expect(page).toHaveTitle('Diploma Mech');
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1 }),
    ).toHaveText('Diploma Mech');

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(violations).toEqual([]);
    const origin = new URL(page.url()).origin;
    expect(requestUrls.filter((url) => new URL(url).origin !== origin)).toEqual(
      [],
    );
    expect(failedUrls).toEqual([]);
    await testInfo.attach('Hello route', {
      body: await page.screenshot({ scale: 'css' }),
      contentType: 'image/png',
    });

    await page.setViewportSize({ width: 320, height: 720 });
    const scrollsHorizontally = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(scrollsHorizontally).toBe(false);
  });
}
