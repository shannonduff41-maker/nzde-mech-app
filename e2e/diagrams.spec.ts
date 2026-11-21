import { expect, test } from '@playwright/test';

import { diagramThemes } from '../src/diagrams/theme';

const primitives = [
  'ForceArrow',
  'MomentArrow',
  'Body',
  'Beam',
  'Support',
  'Hatch',
  'Dimension',
  'Axes',
  'AngleArc',
  'Label',
  'FigureTag',
];

for (const primitive of primitives) {
  test(`${primitive} visual fixtures`, async ({ page }) => {
    await page.goto('/dev/diagrams');
    const section = page.getByRole('region', { name: primitive, exact: true });
    const images = section.getByRole('img');
    await expect(images).toHaveCount(2);
    await page.evaluate(() => document.fonts.ready);

    for (const mode of ['light', 'high-contrast']) {
      const image = section
        .locator(`[data-diagram-mode="${mode}"]`)
        .getByRole('img');
      await expect(image).toHaveAccessibleName(/\S/);
      await expect(image).toHaveAccessibleDescription(/\S/);
      await expect(image.locator(':scope > title')).toHaveText(/\S/);
      await expect(image.locator(':scope > desc')).toHaveText(/\S/);
      await expect(image).toHaveScreenshot(`${primitive}-${mode}.png`, {
        maxDiffPixelRatio: 0.001,
        scale: 'css',
      });
    }
  });
}

test('the gallery reflows and loads its assets locally', async ({
  page,
  baseURL,
}, testInfo) => {
  if (!baseURL) throw new Error('Expected a local preview URL.');
  const origin = new URL(baseURL).origin;
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== origin) {
      externalRequests.push(request.url());
    }
  });
  await page.goto('/dev/diagrams');
  await expect(
    page.getByRole('heading', { name: 'Diagrams', exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await testInfo.attach('Diagram gallery', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page.setViewportSize({ width: 320, height: 844 });
  const main = page.getByRole('main');
  await expect
    .poll(() =>
      main.evaluate((element) => element.scrollWidth - element.clientWidth),
    )
    .toBe(0);
  await testInfo.attach('Diagram gallery at 320 px', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  expect(externalRequests).toEqual([]);
});

for (const mode of ['high-contrast', 'e-ink'] as const) {
  test(`the gallery honours the ${mode} setting`, async ({ page }) => {
    await page.addInitScript((theme) => {
      localStorage.setItem('diploma-mech.theme', theme);
    }, mode);
    await page.goto('/dev/diagrams');
    const theme = diagramThemes[mode];
    const force = page.getByRole('img', { name: 'Vertical load' });
    await expect(force.locator('line')).toHaveAttribute('stroke', theme.force);
    await expect(force.locator('line')).toHaveAttribute(
      'stroke-width',
      String(theme.stroke.heavy),
    );
    const body = page.getByRole('img', { name: 'Filled block' });
    await expect(body.locator('rect[stroke]')).toHaveAttribute(
      'fill',
      theme.paper,
    );
  });
}

test('the SVG adapts its viewBox to keep labels readable at narrow widths', async ({
  page,
}) => {
  await page.goto('/dev/diagrams');
  const force = page.getByRole('img', { name: 'Vertical load' });
  await expect(force).toHaveAttribute('viewBox', '0 0 280 148');
  await page.setViewportSize({ width: 280, height: 720 });
  await expect
    .poll(() =>
      force.evaluate((svg) => {
        if (!(svg instanceof SVGSVGElement)) throw new Error('Expected SVG');
        return svg.viewBox.baseVal.width;
      }),
    )
    .toBeLessThan(280);
  const fontSize = await force.locator('text').evaluate((element) => {
    const svg = element.closest('svg');
    if (!svg) throw new Error('SVG for label is missing.');
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    return parseFloat(getComputedStyle(element).fontSize) * scale;
  });
  expect(fontSize).toBeGreaterThanOrEqual(15);

  const formula = page.getByRole('img', { name: 'Typeset fraction' });
  await expect(formula.locator('foreignObject math mfrac')).toBeVisible();
});
