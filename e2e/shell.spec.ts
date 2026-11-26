import { expect, test } from '@playwright/test';

import type { Locator, Page } from '@playwright/test';

async function tabTo(page: Page, target: Locator, key = 'Tab') {
  for (let tries = 0; tries < 26; tries += 1) {
    if (await target.evaluate((element) => element === document.activeElement))
      return;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

test('keyboard-only navigation reaches all primary destinations, breadcrumbs and theme controls', async ({
  page,
}) => {
  await page.goto('/');
  const main = page.getByRole('main');
  const nav = page.getByRole('navigation', { name: 'Primary' });
  const heading = (name: string) =>
    main.getByRole('heading', { name, level: 1, exact: true });
  async function open(link: Locator, title: string, key = 'Tab') {
    await tabTo(page, link, key);
    await expect(link).toBeFocused();
    expect(
      await link.evaluate((element) => getComputedStyle(element).outlineStyle),
    ).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(heading(title)).toBeVisible();
    await expect(main).toBeFocused();
  }

  await expect(heading('Diploma Mech')).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(main).toBeFocused();

  await open(nav.getByRole('link', { name: 'Study' }), 'Study', 'Shift+Tab');
  await open(
    main.getByRole('link', { name: 'Example paper' }),
    'Sample mechanics',
  );
  await open(
    main.getByRole('link', { name: 'Straight-line motion' }),
    'Straight-line motion',
  );
  await open(
    main.getByRole('link', { name: 'Example checkpoint' }),
    'Checkpoint',
  );
  await open(nav.getByRole('link', { name: 'Study' }), 'Study', 'Shift+Tab');
  await open(
    main.getByRole('link', { name: 'Example paper' }),
    'Sample mechanics',
  );
  await open(
    main.getByRole('link', { name: 'Straight-line motion' }),
    'Straight-line motion',
  );
  await open(
    main.getByRole('link', {
      name: 'Speed and distance along a straight track',
    }),
    'Speed and distance along a straight track',
  );
  await open(
    main.getByRole('link', { name: 'Practice this lesson' }),
    'Practice',
  );

  const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumbs' });
  await open(
    breadcrumbs.getByRole('link', { name: 'Study' }),
    'Study',
    'Shift+Tab',
  );
  await open(nav.getByRole('link', { name: 'Review' }), 'Review', 'Shift+Tab');
  await open(
    nav.getByRole('link', { name: 'Formulas' }),
    'Formulas',
    'Shift+Tab',
  );
  await open(
    main.getByRole('link', { name: 'Example formula book' }),
    'Formula book',
  );
  await open(nav.getByRole('link', { name: 'More' }), 'More', 'Shift+Tab');
  await open(
    main.getByRole('link', { name: 'Example mock exam' }),
    'Mock exam',
  );
  await open(nav.getByRole('link', { name: 'More' }), 'More', 'Shift+Tab');
  await open(main.getByRole('link', { name: 'Search' }), 'Search');
  await open(
    breadcrumbs.getByRole('link', { name: 'More' }),
    'More',
    'Shift+Tab',
  );
  await open(main.getByRole('link', { name: 'Settings' }), 'Settings');

  await page.keyboard.press('Tab');
  await expect(main.getByRole('radio', { name: /^Light/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('html')).toHaveAttribute(
    'data-theme',
    'high-contrast',
  );
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'e-ink');
  await expect(main.getByRole('radio', { name: /^E-ink/ })).toBeChecked();
  await page.reload();
  await expect(main.getByRole('radio', { name: /^E-ink/ })).toBeChecked();

  await open(nav.getByRole('link', { name: 'Home' }), 'Diploma Mech');
});

test('tabs, disclosure, toast and modal respond to the keyboard', async ({
  page,
}) => {
  await page.goto('/dev/components');
  const disclosure = page.getByText('Study details', { exact: true });
  await tabTo(page, disclosure);
  await page.keyboard.press('Enter');
  await expect(
    page.getByText('Three of four sessions completed.'),
  ).toBeVisible();

  const study = page.getByRole('tab', { name: 'Study' });
  const review = page.getByRole('tab', { name: 'Review' });
  await tabTo(page, study);
  await page.keyboard.press('ArrowRight');
  await expect(review).toBeFocused();
  await expect(review).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel', { name: 'Review' })).toBeFocused();

  const check = page.getByRole('button', { name: 'Check queue' });
  await tabTo(page, check);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Review queue checked.')).toBeVisible();
  await expect(check).toBeFocused();
  await tabTo(page, page.getByRole('button', { name: 'Dismiss message' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Review queue checked.')).toBeHidden();
  await expect(check).toBeFocused();

  const trigger = page.getByRole('button', { name: 'Open sample dialog' });
  await tabTo(page, trigger);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Sample dialog' });
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('unknown routes provide a keyboard recovery path', async ({ page }) => {
  await page.goto('/missing');
  const main = page.getByRole('main');
  await expect(
    main.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible();
  await tabTo(page, main.getByRole('link', { name: 'Return home' }));
  await page.keyboard.press('Enter');
  await expect(
    main.getByRole('heading', { name: 'Diploma Mech' }),
  ).toBeVisible();
  await expect(main).toBeFocused();
});

test.describe('network fault injection', () => {
  // The worker otherwise satisfies lazy chunk requests from its precache.
  test.use({ serviceWorkers: 'block' });

  test('a route load failure keeps navigation and provides recovery', async ({
    page,
  }) => {
    await page.goto('/more');
    await expect(
      page.getByRole('heading', { name: 'More', level: 1 }),
    ).toBeVisible();
    await page.route('**/assets/settings-*.js', async (request) => {
      await request.abort();
    });
    const main = page.getByRole('main');
    await tabTo(page, main.getByRole('link', { name: 'Settings' }));
    await page.keyboard.press('Enter');
    await expect(
      main.getByRole('heading', { name: 'This page couldn’t load' }),
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Primary' }),
    ).toBeVisible();
    await tabTo(page, main.getByRole('link', { name: 'Return home' }));
    await page.keyboard.press('Enter');
    await expect(
      main.getByRole('heading', { name: 'Diploma Mech' }),
    ).toBeVisible();
  });
});

const viewports: [number, number][] = [
  [320, 720],
  [360, 800],
  [390, 844],
  [768, 900],
  [1024, 900],
  [1440, 900],
];

for (const [width, height] of viewports) {
  test(`shell layout at ${String(width)} × ${String(height)}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Diploma Mech', level: 1 }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    const brand = await page.getByRole('banner').boundingBox();
    const nav = await page
      .getByRole('navigation', { name: 'Primary' })
      .boundingBox();
    const main = await page.getByRole('main').boundingBox();
    expect(brand).not.toBeNull();
    expect(nav).not.toBeNull();
    expect(main).not.toBeNull();
    if (!brand || !nav || !main)
      throw new Error('The shell landmarks must be rendered.');
    if (width >= 768) {
      expect(nav.x + nav.width).toBeLessThan(main.x);
      expect(nav.y).toBeGreaterThanOrEqual(brand.y + brand.height);
    } else {
      expect(nav.y).toBeGreaterThan(main.y);
      expect(Math.round(nav.y + nav.height)).toBe(height);
    }

    const name = `shell-${String(width)}x${String(height)}`;
    const screenshot = testInfo.outputPath(`${name}.png`);
    await page.screenshot({ path: screenshot, scale: 'css' });
    await testInfo.attach(name, { path: screenshot, contentType: 'image/png' });
  });
}
