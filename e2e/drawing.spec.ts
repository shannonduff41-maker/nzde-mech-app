import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Locator, Page, TestInfo } from '@playwright/test';

const lesson = '/p/DE4103/m/m03/l/l05';
const drill = (number: string, template: string) =>
  `/practice/DE4103.m03.l${number}?template=DE4103.m03.t.${template}`;

async function allowStudyAhead(page: Page) {
  await page.goto('/settings');
  const control = page.getByRole('checkbox', { name: 'Allow study ahead' });
  await control.press('Space');
  await expect(control).toBeChecked();
  await expect(page.getByText('Study settings saved.')).toBeVisible();
}

async function accessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations).toEqual([]);
}

async function drawFromOrigin(canvas: Locator) {
  await canvas.press('Enter');
  await canvas.press('ArrowRight');
  await canvas.press('Enter');
}

async function tapGridEndpoints(page: Page, canvas: Locator) {
  await canvas.scrollIntoViewIfNeeded();
  const endpoints = await canvas.evaluate((button) => {
    const line = button.parentElement?.querySelector('svg polyline');
    if (!(line instanceof SVGPolylineElement)) return [];
    const matrix = line.getScreenCTM();
    if (!matrix) return [];
    return [0, 1].map((i) => {
      const point = line.points.getItem(i).matrixTransform(matrix);
      return { x: point.x, y: point.y };
    });
  });
  expect(endpoints).toHaveLength(2);
  for (const { x, y } of endpoints) await page.touchscreen.tap(x, y);
}

async function attach(info: TestInfo, label: string, screenshot: Buffer) {
  await info.attach(label, { body: screenshot, contentType: 'image/png' });
}

test('traces three views, resumes its grid and marks it offline', async ({
  page,
  context,
}, info) => {
  await allowStudyAhead(page);
  await page.goto('/p/DE4103/m/m03/l/l01');
  const overlay = page.getByRole('checkbox', { name: 'Show reference' });
  await expect(overlay).toHaveCount(0);
  await page.getByText('Open sketch grid', { exact: true }).click();
  await expect(overlay).toBeVisible();
  await overlay.check();
  await expect(overlay).toBeChecked();
  await page.goto(lesson);
  await page
    .getByRole('link', { name: 'Draw three views including hidden edges' })
    .click();
  const front = page.getByRole('button', { name: 'Draw on front view grid' });
  const top = page.getByRole('button', { name: 'Draw on top view grid' });
  await expect(front).toBeVisible();
  const mobile = info.project.name === 'webkit-iphone-13';
  if (mobile) await tapGridEndpoints(page, front);
  else await drawFromOrigin(front);
  await expect(
    page.getByRole('status').filter({ hasText: /1 segment\./u }),
  ).toBeVisible();
  const topRadio = page.getByRole('radio', { name: 'Top', exact: true });
  if (mobile) await topRadio.tap();
  else await topRadio.press('Space');
  await drawFromOrigin(top);
  await expect(
    page.getByText('Saved on this device.', { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  await context.setOffline(true);
  await page.reload();
  await expect(front).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: /1 segment\./u }),
  ).toBeVisible();
  await page.getByRole('radio', { name: /^Top/u }).check();
  await expect(top).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: /1 segment\./u }),
  ).toBeVisible();
  await accessibility(page);
  await page.evaluate(() => document.fonts.ready);
  await attach(
    info,
    'Projection editor at project viewport',
    await page.screenshot({ scale: 'css' }),
  );
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByText(/^Front: 0\/1/u)).toBeVisible();
  await expect(page.getByText(/^Top: 0\/1/u)).toBeVisible();
  await expect(page.getByText(/^Right: 0\/1/u)).toBeVisible();
  await page.getByText('View worked solution', { exact: true }).click();
  await expect(
    page.getByRole('img', { name: 'Third-angle orthographic views' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test('marks line and dimension hotspots with native touch and keyboard controls', async ({
  page,
}, info) => {
  await allowStudyAhead(page);
  const mobile = info.project.name === 'webkit-iphone-13';
  const select = async (button: Locator) => {
    if (mobile) await button.tap();
    else await button.press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  };
  await page.goto(drill('06', 'hidden-line-spot'));
  await select(page.getByRole('button', { name: /^B\. Short dashed/u }));
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByText('Correct regions selected.')).toBeVisible();
  await page.goto(drill('07', 'dimension-errors'));
  for (const marker of ['A', 'B', 'C', 'E'])
    await select(
      page.getByRole('button', { name: new RegExp(`^${marker}\\. `, 'u') }),
    );
  await accessibility(page);
  const figure = page.getByRole('img', {
    name: 'Marked-up bracket drawing for a dimension audit',
  });
  await figure.scrollIntoViewIfNeeded();
  await attach(
    info,
    'Dimensioning hotspot at project viewport',
    await page.screenshot({ scale: 'css' }),
  );
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByText('Correct regions selected.')).toBeVisible();
  await expect(
    page.getByText('4 / 4 marks', { exact: true }).first(),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() =>
      figure.locator('text').evaluateAll((labels) =>
        labels.every((label) => {
          if (!(label instanceof SVGTextElement) || !label.ownerSVGElement)
            return false;
          const bounds = label.getBBox();
          return (
            bounds.x + bounds.width <=
            label.ownerSVGElement.viewBox.baseVal.width
          );
        }),
      ),
    )
    .toBe(true);
});

test('checkpoint opens both independently seeded projection questions', async ({
  page,
}) => {
  await allowStudyAhead(page);
  await page.clock.setFixedTime(new Date('2026-11-28T00:00:00Z'));
  await page.goto('/checkpoint/DE4103.m03');
  await page.getByRole('button', { name: 'Start checkpoint' }).click();
  await expect(page.getByRole('timer')).toHaveText('25:00');
  const next = page.getByRole('button', { name: 'Next question', exact: true });
  for (let i = 0; i < 3; i++) await next.click();
  const source = page.getByRole('img', { name: 'Isometric view', exact: true });
  await expect(source).toBeVisible();
  await expect(
    page.getByRole('button', { name: /hint|calculator/iu }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('radio', { name: 'Hidden', exact: true }),
  ).toBeVisible();
  await drawFromOrigin(
    page.getByRole('button', { name: 'Draw on front view grid' }),
  );
  await accessibility(page);
  await next.click();
  await expect(
    page.getByRole('heading', { name: /^Question 5\. Draw the front/u }),
  ).toBeVisible();
  await expect(source).toBeVisible();
  await page
    .getByRole('button', { name: 'Submit checkpoint', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Confirm submission', exact: true })
    .click();
  await expect(
    page.getByText('Checkpoint below pass threshold', { exact: true }),
  ).toBeVisible();
});

const teachingReview = test.extend({ serviceWorkers: 'block' });

for (const setup of [
  {
    number: '05',
    template: 'iso-to-ortho',
    source: 'Isometric view',
    model: 'Third-angle orthographic views',
  },
  {
    number: '02',
    template: 'ortho-to-iso',
    source: 'Third-angle orthographic views',
    model: 'Isometric view',
  },
]) {
  teachingReview(
    `teaching review for five seeded ${setup.template} instances`,
    async ({ page }, info) => {
      teachingReview.setTimeout(100_000);
      await allowStudyAhead(page);
      await page.goto(drill(setup.number, setup.template));
      const source = page
        .getByRole('img', { name: setup.source, exact: true })
        .first();
      const option = page.getByRole('radio', { name: /^Option A/u });
      const worked = page.getByText('View worked solution', { exact: true });
      const solution = worked
        .locator('..')
        .getByRole('img', { name: setup.model, exact: true });
      const capture = async (label: string, figure: Locator) => {
        await attach(
          info,
          label,
          await figure.screenshot({ animations: 'disabled', scale: 'css' }),
        );
      };
      for (let seed = 2026; seed <= 2030; seed++) {
        await expect(source).toBeVisible();
        await capture(`${setup.template} ${String(seed)} prompt`, source);
        if (setup.template === 'ortho-to-iso') {
          await expect(
            page.getByRole('radio', { name: /^Option [A-D]/u }),
          ).toHaveCount(4);
          if (seed === 2026) await accessibility(page);
          await capture(
            `ortho-to-iso ${String(seed)} alternatives`,
            option.locator('../../..'),
          );
          if (info.project.name === 'webkit-iphone-13') await option.tap();
          else await option.press('Space');
          await expect(option).toBeChecked();
        } else {
          await drawFromOrigin(
            page.getByRole('button', { name: 'Draw on front view grid' }),
          );
        }
        await page.getByRole('button', { name: 'Check answers' }).click();
        await worked.click();
        await expect(solution).toBeVisible();
        await capture(`${setup.template} ${String(seed)} solution`, solution);
        if (seed < 2030) {
          await page.getByRole('button', { name: 'Try a similar one' }).click();
          await expect(
            page.getByRole('button', { name: 'Check answers' }),
          ).toBeVisible();
        }
      }
    },
  );
}
