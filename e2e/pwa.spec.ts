import { readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { pwaDeployment } from './pwa-deploy';
import { routes } from './routes';

import type { Page } from '@playwright/test';

async function installed(page: Page) {
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
}

test('first visit installs the app, then every registered route opens offline', async ({
  page,
  context,
  browserName,
}) => {
  const external: string[] = [];
  const origin = new URL(test.info().project.use.baseURL ?? '').origin;
  context.on('request', (request) => {
    if (new URL(request.url()).origin !== origin) external.push(request.url());
  });

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Diploma Mech' }),
  ).toBeVisible();
  await installed(page);
  const manifest = page.locator('link[rel="manifest"]');
  await expect(manifest).toHaveAttribute('href', '/manifest.webmanifest');
  const response = await context.request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({
    id: '/',
    name: 'Diploma Mech',
    short_name: 'DipMech',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    theme_color: '#17706f',
    icons: [192, 512].map((size) => ({
      sizes: `${String(size)}x${String(size)}`,
      purpose: 'any maskable',
    })),
  });
  if (browserName === 'chromium') {
    const cdp = await context.newCDPSession(page);
    const { installabilityErrors } = await cdp.send(
      'Page.getInstallabilityErrors',
    );
    expect(installabilityErrors).toEqual([]);
    await cdp.detach();
  }

  // Comparing against the emitted files automatically includes each lazy paper chunk
  // and its imports as programme content lands.
  const assetDir = 'dist/assets';
  const emittedAssets = await readdir(assetDir, {
    recursive: true,
    withFileTypes: true,
  });
  const fonts = await readdir('dist/fonts');
  const cachedPaths = await page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(
      names.map(async (name) => (await caches.open(name)).keys()),
    );
    return requests.flat().map((request) => new URL(request.url).pathname);
  });
  expect(cachedPaths).toEqual(
    expect.arrayContaining([
      '/index.html',
      '/manifest.webmanifest',
      '/pwa-192.svg',
      '/pwa-512.svg',
      ...emittedAssets
        .filter((asset) => asset.isFile())
        .map(
          (asset) =>
            `/assets/${relative(assetDir, join(asset.parentPath, asset.name))}`,
        ),
      ...fonts
        .filter((font) => font.endsWith('.woff2'))
        .map((font) => `/fonts/${font}`),
    ]),
  );

  await context.setOffline(true);
  try {
    await page.reload();
    const navigation = page.getByRole('navigation', { name: 'Primary' });
    await expect(navigation).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Diploma Mech' }),
    ).toBeVisible();

    // Follow links first so the first run of these lazy routes has no network.
    await navigation.getByRole('link', { name: 'Study' }).click();
    for (const name of [
      'Example paper',
      'Example module',
      'Example lesson',
      'Example practice',
    ])
      await page.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name: 'Practice' })).toBeVisible();

    // Share the axe route matrix. Add real lesson, practice and exam cases there as they land.
    for (const { path, heading } of routes) {
      await test.step(`Open ${path} offline`, async () => {
        await page.goto(path);
        await expect(
          page.getByRole('heading', { level: 1, name: heading, exact: true }),
        ).toBeVisible();
      });
    }
  } finally {
    await context.setOffline(false);
  }
  expect(external).toEqual([]);
});

test('a second build waits through unsaved input and other tabs, then reloads on request', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(60_000);
  const deployment = await pwaDeployment(testInfo.outputPath('release'));
  try {
    await page.goto(`${deployment.origin}/settings`);
    await installed(page);
    const version = page.locator('meta[name="release"]');
    await expect(version).toHaveCount(0);

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download backup' }).click();
    const backup = await download;
    const path = testInfo.outputPath('backup.json');
    await backup.saveAs(path);
    await page.getByLabel('Import a backup').setInputFiles(path);
    const preview = page.getByRole('dialog', { name: 'Preview backup' });
    await expect(preview).toBeVisible();
    await preview.getByRole('radio', { name: /^Replace/ }).check();

    deployment.deploy();
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await expect
      .poll(() =>
        page.evaluate(
          async () => (await navigator.serviceWorker.ready).waiting?.state,
        ),
      )
      .toBe('installed');
    const reload = page.getByRole('button', { name: 'Reload', exact: true });
    await expect(reload).toHaveCount(0);
    await expect(
      preview.getByRole('radio', { name: /^Replace/ }),
    ).toBeChecked();
    await expect(version).toHaveCount(0);

    await preview.getByRole('button', { name: 'Close' }).click();
    await expect(reload).toBeVisible();
    await expect(version).toHaveCount(0);

    // A backup read can outlive Settings when the learner navigates away.
    await page.evaluate(() => {
      Object.defineProperty(File.prototype, 'text', {
        async value(this: File) {
          document.documentElement.dataset.backupRead = 'pending';
          await new Promise<void>((resolve) => {
            window.addEventListener(
              'release-test-backup',
              () => {
                resolve();
              },
              { once: true },
            );
          });
          return Blob.prototype.text.call(this);
        },
      });
    });
    await page.getByLabel('Import a backup').setInputFiles(path);
    await expect(page.locator('html')).toHaveAttribute(
      'data-backup-read',
      'pending',
    );
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'More' })
      .click();
    await expect(page.getByRole('heading', { name: 'More' })).toBeVisible();
    await expect(reload).toHaveCount(0);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('release-test-backup'));
    });
    await expect(reload).toBeVisible();

    const other = await context.newPage();
    await other.goto(`${deployment.origin}/`);
    await expect(
      other.getByRole('heading', { name: 'Diploma Mech' }),
    ).toBeVisible();
    await reload.click();
    await expect(
      page.getByText('Update ready. Close other Diploma Mech tabs to reload.'),
    ).toBeVisible();
    await expect(version).toHaveCount(0);
    await other.close();

    await page.goto(`${deployment.origin}/`);
    await expect(reload).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await testInfo.attach('Update toast', {
      body: await page.screenshot({ scale: 'css' }),
      contentType: 'image/png',
    });

    const viewport = page.viewportSize();
    if (viewport) {
      await page.setViewportSize({ width: 320, height: viewport.height });
      await expect(reload).toBeInViewport();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      await page.setViewportSize(viewport);
    }

    await reload.focus();
    await expect(reload).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(version).toHaveAttribute('content', deployment.buildMarker);
    await expect(reload).toHaveCount(0);
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(version).toHaveAttribute('content', deployment.buildMarker);
      await expect(
        page.getByRole('heading', { name: 'Diploma Mech' }),
      ).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  } finally {
    await deployment.close();
  }
});
