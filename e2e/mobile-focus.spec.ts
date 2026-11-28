import { expect, test } from '@playwright/test';

import { routes } from './routes';

const focusableSelector =
  ':is(a[href], area[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]:not([contenteditable="false"])):visible:not(:disabled, [inert], [inert] *)';

test('route changes reset the phone scroll area and focus main', async ({
  page,
}) => {
  await page.goto('/dev/components');
  const main = page.getByRole('main');
  const nav = page.getByRole('navigation', { name: 'Primary' });
  const dialogButton = main.getByRole('button', { name: 'Open sample dialog' });
  await dialogButton.scrollIntoViewIfNeeded();
  await nav.getByRole('link', { name: 'Home' }).click();
  await expect(
    main.getByRole('heading', { name: 'Diploma Mech' }),
  ).toBeInViewport();
  await expect(main).toBeFocused();

  await main.getByRole('link', { name: 'Formulas' }).scrollIntoViewIfNeeded();
  await page.goBack();
  await expect(
    main.getByRole('heading', { name: 'Components' }),
  ).toBeInViewport({ ratio: 1 });
  await expect(main).toBeFocused();
});

for (const { path, heading } of routes) {
  test(`bottom navigation leaves main controls unobscured on ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    const main = page.getByRole('main');
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(
      main.getByRole('heading', { name: heading, level: 1 }),
    ).toBeVisible();
    await expect(nav).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => document.fonts.ready);

    const navBox = await nav.boundingBox();
    if (!navBox) throw new Error('Primary navigation must be rendered.');
    const focusable = main.locator(focusableSelector);

    // IntersectionObserver clips each control to the viewport and its scroll containers.
    // A control further down the page only counts if it is actually rendered under the nav.
    const initialOverlaps = await focusable.evaluateAll(
      (elements, navBox) =>
        new Promise<string[]>((resolve) => {
          if (elements.length === 0) {
            resolve([]);
            return;
          }
          const observer = new IntersectionObserver((entries) => {
            observer.disconnect();
            resolve(
              entries
                .filter(
                  ({ intersectionRect: rect }) =>
                    rect.width > 0 &&
                    rect.height > 0 &&
                    rect.left < navBox.x + navBox.width &&
                    rect.right > navBox.x &&
                    rect.top < navBox.y + navBox.height &&
                    rect.bottom > navBox.y,
                )
                .map(
                  ({ target }) =>
                    `${target.tagName} ${target.textContent.trim()}`,
                ),
            );
          });
          for (const element of elements) observer.observe(element);
        }),
      navBox,
    );
    expect(
      initialOverlaps,
      'Controls overlapping navigation at initial scroll',
    ).toEqual([]);

    // Resolve lesson diagrams before collecting their controls in tab order.
    for (const figure of await main.locator('[data-lesson] figure').all()) {
      await figure.scrollIntoViewIfNeeded();
      await expect(figure.getByText('Loading diagram…')).toHaveCount(0);
    }

    for (const control of await focusable.all()) {
      await control.focus();
      await control.scrollIntoViewIfNeeded();
      await expect(control).toBeFocused();
      await expect(control).toBeInViewport({ ratio: 1 });

      const controlBox = await control.boundingBox();
      const currentNavBox = await nav.boundingBox();
      if (!controlBox || !currentNavBox)
        throw new Error('Focused controls and navigation must be rendered.');
      expect(
        controlBox.y + controlBox.height,
        `Focused control ${control.toString()} must sit above the navigation`,
      ).toBeLessThanOrEqual(currentNavBox.y);
    }
  });
}

test('primary study rows have a full-width tap target at least 44 px tall', async ({
  page,
}) => {
  async function check(links: ReturnType<typeof page.locator>) {
    await expect(links.first()).toBeVisible();
    for (const link of await links.all()) {
      const box = await link.boundingBox();
      expect(box?.height, await link.innerText()).toBeGreaterThanOrEqual(44);
      expect(
        await link.evaluate((row) => {
          const parent = row.parentElement;
          if (!parent) throw new Error('Study link should have a container.');
          const { paddingInlineStart, paddingInlineEnd } =
            getComputedStyle(parent);
          return Math.abs(
            row.getBoundingClientRect().width -
              (parent.clientWidth -
                parseFloat(paddingInlineStart) -
                parseFloat(paddingInlineEnd)),
          );
        }),
        await link.innerText(),
      ).toBeLessThanOrEqual(2);
    }
  }

  await page.goto('/study');
  await check(
    page.getByRole('navigation', { name: 'Primary' }).getByRole('link'),
  );
  for (const path of [
    '/',
    '/study',
    '/p/DE4103',
    '/p/DE4103/m/m01',
    '/p/DE0000/m/m01/l/l01',
    '/checkpoint/DE0000.m01',
    '/exam/DE0000/mock-a',
  ]) {
    await page.goto(path);
    await check(page.locator('main [data-study-link]'));
  }
});
