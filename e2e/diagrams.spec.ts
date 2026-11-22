import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { diagramThemes } from '../src/diagrams/theme';

import type { DiagramMode } from '../src/diagrams/theme';
import type { Page } from '@playwright/test';

// Offline navigation and precache coverage live in pwa.spec.ts.
test.use({ serviceWorkers: 'block' });

const fixtureGroups = {
  primitives: {
    ForceArrow: 2,
    MomentArrow: 2,
    Body: 2,
    Beam: 2,
    Support: 2,
    Hatch: 2,
    Dimension: 2,
    Axes: 2,
    AngleArc: 2,
    Label: 2,
    FigureTag: 2,
  },
  materials: {
    TieBar: 1,
    TensileSpecimen: 1,
    StressStrainCurve: 3,
  },
  statics: {
    ParticleFBD: 1,
    ForcePolygon: 2,
    PulleySystem: 2,
    BeamLoads: 2,
    CompositeArea: 1,
  },
  dynamics: {
    VTGraph: 2,
    Projectile: 2,
    Collision: 2,
  },
};
const fixtures = Object.values(fixtureGroups).flatMap((group) =>
  Object.entries(group),
);

async function openGallery(page: Page, mode: DiagramMode, component?: string) {
  await page.addInitScript((theme) => {
    localStorage.setItem('diploma-mech.theme', theme);
  }, mode);
  await page.goto(
    component
      ? `/dev/diagrams?${new URLSearchParams({ component })}`
      : '/dev/diagrams',
  );
  await expect(
    page.getByRole('heading', { name: 'Diagrams', exact: true }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
}

function fixtureImages(page: Page, primitive: string) {
  return page
    .getByRole('region', { name: primitive, exact: true })
    .getByRole('img');
}

for (const [group, fixtures] of Object.entries(fixtureGroups)) {
  for (const mode of ['light', 'high-contrast'] as const) {
    test(`${group} visual fixtures in ${mode}`, async ({ page }) => {
      await openGallery(page, mode);
      await page.evaluate(() => document.fonts.ready);

      for (const [component, count] of Object.entries(fixtures)) {
        await test.step(component, async () => {
          const images = fixtureImages(page, component);
          await expect(images).toHaveCount(count);
          for (const [index, image] of (await images.all()).entries()) {
            await expect(image).toHaveAccessibleName(/\S/);
            await expect(image).toHaveAccessibleDescription(/\S/);
            await expect(image.locator(':scope > title')).toHaveText(/\S/);
            await expect(image.locator(':scope > desc')).toHaveText(/\S/);
            const picture =
              index === 1 &&
              (component === 'BeamLoads' || component === 'VTGraph')
                ? image.locator('..')
                : image;
            await picture.scrollIntoViewIfNeeded();
            await expect(picture).toHaveScreenshot(
              `${component}-${String(index + 1)}-${mode}.png`,
              {
                maxDiffPixelRatio: 0.001,
                scale: 'css',
              },
            );
          }
        });
      }
    });
  }
}

for (const [primitive, count] of fixtures) {
  test(`${primitive} fixtures use only black and white paint in e-ink`, async ({
    page,
  }) => {
    await openGallery(page, 'e-ink', primitive);
    await expect(page.getByRole('main').getByRole('region')).toHaveCount(1);
    const images = fixtureImages(page, primitive);
    await expect(images).toHaveCount(count);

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

test('beam and velocity handles work with the keyboard and update their data tables', async ({
  page,
}, testInfo) => {
  await openGallery(page, 'high-contrast');
  const beam = page.getByRole('region', { name: 'BeamLoads', exact: true });
  const position = beam.getByRole('slider', { name: 'Point load position' });
  const figure = beam.getByRole('img').nth(1);
  await expect(figure).toHaveAccessibleDescription(
    /A 23.3 kN upwards, B 18.8 kN upwards/,
  );
  await position.focus();
  await expect(position).toBeFocused();
  await expect(position).toHaveCSS('outline-style', 'solid');
  await position.press('ArrowRight');
  await expect(position).toHaveAttribute(
    'aria-valuetext',
    '2.5 m from the left end',
  );
  await expect(figure).toHaveAccessibleDescription(
    /A 22.5 kN upwards, B 19.5 kN upwards/,
  );
  await beam.getByText('Show data table').click();
  await expect(beam.getByRole('row', { name: /Reaction A/ })).toContainText(
    '22.5 kN up',
  );
  await testInfo.attach('Beam editor and data table', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });

  const graph = page.getByRole('region', { name: 'VTGraph', exact: true });
  const velocity = graph.getByRole('slider', { name: 'Point 2 velocity' });
  await graph.getByLabel('Point to edit').press('Tab');
  await expect(velocity).toBeFocused();
  await expect(velocity).toHaveCSS('outline-style', 'solid');
  await velocity.press('ArrowUp');
  await expect(velocity).toHaveAttribute('aria-valuetext', '9 m/s');
  await expect(graph.getByRole('img').nth(1)).toHaveAccessibleDescription(
    /At 4 s the velocity is 9 m\/s/,
  );
  const time = graph.getByRole('slider', { name: 'Time at point 2' });
  await time.press('ArrowRight');
  await expect(time).toHaveAttribute('aria-valuetext', '4.5 s');
  await graph.getByText('Show data table').click();
  await expect(graph.getByRole('row', { name: /^4.5 / })).toContainText('9');
  await graph.getByLabel('Point to edit').selectOption('2');
  await expect(
    graph.getByRole('slider', { name: 'Point 3 velocity' }),
  ).toHaveAttribute('aria-valuetext', '8 m/s');
  const accessibility = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test('the beam handle follows pointer movement along the span', async ({
  page,
}) => {
  await openGallery(page, 'light');
  const position = page.getByRole('slider', { name: 'Point load position' });
  await position.scrollIntoViewIfNeeded();
  const box = await position.boundingBox();
  if (!box) throw new Error('Expected a visible beam editor');
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 22 + (box.width - 44) * 0.25, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 22 + (box.width - 44) * 0.75, y, { steps: 6 });
  await page.mouse.up();
  await expect(position).toHaveAttribute(
    'aria-valuetext',
    '6 m from the left end',
  );
});
