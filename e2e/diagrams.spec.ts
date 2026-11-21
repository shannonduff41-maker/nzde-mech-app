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
      await expect(image).toHaveScreenshot(`${primitive}-${mode}.png`, {
        maxDiffPixelRatio: 0.001,
        scale: 'css',
      });
    }
  });
}

test('the gallery honours the e-ink setting and keeps labels readable when the SVG resizes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(() => {
    localStorage.setItem('diploma-mech.theme', 'e-ink');
  });
  await page.goto('/dev/diagrams');

  const force = page.getByRole('img', { name: 'Vertical load' });
  await expect(force.locator('line')).toHaveAttribute(
    'stroke',
    diagramThemes['e-ink'].force,
  );
  await page.setViewportSize({ width: 280, height: 720 });
  await expect(force).not.toHaveAttribute('viewBox', '0 0 280 148');
  await expect
    .poll(() =>
      force.locator('text').evaluate((element) => {
        const svg = element.closest('svg');
        if (!svg) throw new Error('SVG for label is missing.');
        const scale =
          svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        return parseFloat(getComputedStyle(element).fontSize) * scale;
      }),
    )
    .toBeGreaterThanOrEqual(15);

  const formula = page.getByRole('img', { name: 'Typeset fraction' });
  await expect(formula.locator('foreignObject math mfrac')).toBeVisible();
});
