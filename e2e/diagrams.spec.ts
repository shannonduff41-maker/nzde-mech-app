import { expect, test } from '@playwright/test';

import { diagramThemes } from '../src/diagrams/theme';

import type { DiagramMode } from '../src/diagrams/theme';
import type { Page } from '@playwright/test';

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

async function openGallery(page: Page, mode: DiagramMode) {
  await page.addInitScript((theme) => {
    localStorage.setItem('diploma-mech.theme', theme);
  }, mode);
  await page.goto('/dev/diagrams');
  await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
}

function fixtureImages(page: Page, primitive: string) {
  return page
    .getByRole('region', { name: primitive, exact: true })
    .getByRole('img');
}

for (const primitive of primitives) {
  for (const mode of ['light', 'high-contrast'] as const) {
    test(`${primitive} visual fixtures in ${mode}`, async ({ page }) => {
      await openGallery(page, mode);
      const images = fixtureImages(page, primitive);
      await expect(images).toHaveCount(2);
      await page.evaluate(() => document.fonts.ready);

      for (const [index, image] of (await images.all()).entries()) {
        await expect(image).toHaveAccessibleName(/\S/);
        await expect(image).toHaveAccessibleDescription(/\S/);
        await expect(image.locator(':scope > title')).toHaveText(/\S/);
        await expect(image.locator(':scope > desc')).toHaveText(/\S/);
        await expect(image).toHaveScreenshot(
          `${primitive}-${String(index + 1)}-${mode}.png`,
          {
            maxDiffPixelRatio: 0.001,
            scale: 'css',
          },
        );
      }
    });
  }

  test(`${primitive} fixtures use only black and white paint in e-ink`, async ({
    page,
  }) => {
    await openGallery(page, 'e-ink');
    const images = fixtureImages(page, primitive);
    await expect(images).toHaveCount(2);

    for (const image of await images.all()) {
      const invalidPaint = await image.evaluate((svg) => {
        const solidColours = ['rgb(0, 0, 0)', 'rgb(255, 255, 255)'];
        const allowedPaint = {
          fill: ['none', ...solidColours],
          stroke: ['none', ...solidColours],
          color: solidColours,
          'background-color': ['rgba(0, 0, 0, 0)', ...solidColours],
          'background-image': ['none'],
          'stop-color': solidColours,
          opacity: ['1'],
          'fill-opacity': ['1'],
          'stroke-opacity': ['1'],
          'stop-opacity': ['1'],
        };
        // Check the SVG and its descendants, including hatch definitions and MathML labels.
        return [svg, ...svg.querySelectorAll('*')].flatMap((element) => {
          const style = getComputedStyle(element);
          return Object.entries(allowedPaint).flatMap(([property, allowed]) => {
            const value = style.getPropertyValue(property);
            if (allowed.includes(value)) return [];
            if (property === 'fill' || property === 'stroke') {
              const id = /^url\("#([^"]+)"\)$/.exec(value)?.[1];
              if (id && svg.querySelector(`pattern#${CSS.escape(id)}`))
                return [];
            }
            return [`${element.localName} ${property}: ${value}`];
          });
        });
      });
      const title = await image.locator(':scope > title').textContent();
      expect(
        invalidPaint,
        `${primitive} fixture: ${title ?? 'untitled'}`,
      ).toEqual([]);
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
    await openGallery(page, mode);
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
