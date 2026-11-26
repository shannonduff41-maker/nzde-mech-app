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

const manifestIcons = [
  { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  {
    src: '/pwa-maskable-512.png',
    sizes: '512x512',
    type: 'image/png',
    purpose: 'maskable',
  },
];

async function checkIcon(
  page: Page,
  src: string,
  size: number,
  maskable = false,
) {
  const icon = await page.evaluate(
    async ({ src, maskable }) => {
      const response = await fetch(src);
      const blob = await response.blob();
      const image = await createImageBitmap(blob);
      const { width, height } = image;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Cannot inspect the PNG pixels.');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      let opaque = true;
      let artwork = 0;
      let outsideSafeZone = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] !== 255) opaque = false;
        if (
          data[i] === data[0] &&
          data[i + 1] === data[1] &&
          data[i + 2] === data[2]
        )
          continue;
        artwork++;
        if (maskable) {
          const pixel = i / 4;
          const x = (pixel % width) + 0.5 - width / 2;
          const y = Math.floor(pixel / width) + 0.5 - height / 2;
          if (Math.hypot(x, y) > width * 0.4) outsideSafeZone++;
        }
      }
      return {
        ok: response.ok,
        type: blob.type,
        bytes: blob.size,
        width,
        height,
        opaque,
        artwork,
        outsideSafeZone,
      };
    },
    { src, maskable },
  );
  expect(icon).toMatchObject({
    ok: true,
    type: 'image/png',
    width: size,
    height: size,
    opaque: true,
    outsideSafeZone: 0,
  });
  expect(icon.bytes).toBeLessThan(10_000);
  expect(icon.artwork).toBeGreaterThan(0);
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
    icons: manifestIcons,
  });
  const touchIcon = page.locator('link[rel="apple-touch-icon"]');
  await expect(touchIcon).toHaveAttribute('href', '/apple-touch-icon.png');
  await expect(
    page.locator('meta[name="apple-mobile-web-app-title"]'),
  ).toHaveAttribute('content', 'DipMech');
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
      '/apple-touch-icon.png',
      ...manifestIcons.map(({ src }) => src),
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

    await checkIcon(page, '/apple-touch-icon.png', 180);
    for (const { src, sizes, purpose } of manifestIcons) {
      await checkIcon(
        page,
        src,
        Number.parseInt(sizes, 10),
        purpose === 'maskable',
      );
    }

    // Follow links first so the first run of these lazy routes has no network.
    await navigation.getByRole('link', { name: 'Study' }).click();
    for (const name of [
      'Example paper',
      'Straight-line motion',
      'Speed and distance along a straight track',
      'Practice this lesson',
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
    await test.step('the overlay leaves main in place and yields to a focused input', async () => {
      const main = page.getByRole('main');
      const heading = main.getByRole('heading', { name: 'More' });
      await page.evaluate(() => document.fonts.ready);
      const mainBefore = await main.boundingBox();
      const headingBefore = await heading.boundingBox();
      await page.evaluate(() => {
        window.dispatchEvent(new Event('release-test-backup'));
      });
      const toast = page.locator('[data-update-toast]');
      await expect(toast.getByRole('status')).toHaveText('Update ready.');
      await expect(reload).toBeInViewport();
      await expect(toast).toHaveCSS('opacity', '1');
      const box = await toast.boundingBox();
      if (!box) throw new Error('The update toast must have a bounding box.');
      expect(await main.boundingBox()).toEqual(mainBefore);
      expect(await heading.boundingBox()).toEqual(headingBefore);
      if (testInfo.project.use.isMobile) {
        const nav = await page
          .getByRole('navigation', { name: 'Primary' })
          .boundingBox();
        if (!nav) throw new Error('The phone navigation must be rendered.');
        expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
      }

      // Simulate a study input at the toast's position to exercise an actual collision.
      await main.evaluate((element, { x, y }) => {
        const input = document.createElement('input');
        input.setAttribute('aria-label', 'Test answer');
        input.style.position = 'fixed';
        input.style.left = `${String(x + 8)}px`;
        input.style.top = `${String(y + 8)}px`;
        element.append(input);
      }, box);
      const input = main.getByRole('textbox', { name: 'Test answer' });
      await input.focus();
      await expect(input).toBeFocused();
      await expect(toast).toHaveCSS('opacity', '0');
      await expect(toast.getByRole('status')).toHaveText('Update ready.');
      await page.keyboard.press('Tab');
      await expect(reload).toBeFocused();
      await expect(toast).toHaveCSS('opacity', '1');
      await input.evaluate((element) => {
        element.remove();
      });
    });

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
