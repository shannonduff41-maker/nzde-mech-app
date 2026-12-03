import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { allowStudyAhead } from './study-ahead';

import type { Locator, Page } from '@playwright/test';

const graphLesson = '/p/DE4101/m/m02/l/l02';

async function axe(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations).toEqual([]);
}

async function move(canvas: Locator, key: string, count: number) {
  for (let i = 0; i < count; i++) await canvas.press(key);
}

async function tapRise(
  page: Page,
  canvas: Locator,
  rise: number,
  peak: number,
  total: number,
) {
  await canvas.scrollIntoViewIfNeeded();
  const points = await canvas.evaluate(
    (button, { rise, peak, total }) => {
      const axes = button.parentElement?.querySelector('svg polyline');
      if (!(axes instanceof SVGPolylineElement)) return [];
      const matrix = axes.getScreenCTM();
      if (!matrix || axes.points.length !== 3) return [];
      const top = axes.points.getItem(0).matrixTransform(matrix);
      const origin = axes.points.getItem(1).matrixTransform(matrix);
      const right = axes.points.getItem(2).matrixTransform(matrix);
      return [
        { x: origin.x, y: origin.y },
        {
          x: origin.x + (right.x - origin.x) * (rise / total),
          y: origin.y + (top.y - origin.y) * (peak / (peak + (peak % 2))),
        },
      ];
    },
    { rise, peak, total },
  );
  expect(points).toHaveLength(2);
  for (const { x, y } of points) await page.touchscreen.tap(x, y);
}

test('explores the velocity graph and resumes and marks a sketch offline', async ({
  page,
  context,
}, info) => {
  await allowStudyAhead(page);
  await page.goto(graphLesson);
  await expect(
    page.getByRole('heading', { name: 'Velocity–time graphs' }),
  ).toBeVisible();
  await page
    .getByRole('figure', { name: /^Drag a point/u })
    .scrollIntoViewIfNeeded();
  const slider = page.getByRole('slider', { name: 'Point 2 velocity' });
  await expect(slider).toHaveAttribute('aria-valuetext', '4 m/s');
  await slider.press('ArrowUp');
  await expect(slider).toHaveAttribute('aria-valuetext', '5 m/s');
  await page.getByText('Show data table', { exact: true }).click();
  await expect(
    page.getByRole('cell', { name: '5', exact: true }).last(),
  ).toBeVisible();
  await axe(page);
  await page.getByRole('link', { name: 'sketch a fresh graph' }).click();

  const canvas = page.getByRole('button', {
    name: 'Draw on velocity–time grid',
  });
  await expect(canvas).toBeVisible();
  const stem = await page.getByText(/^A trolley moves forwards/u).innerText();
  const data = /to (\d+) m\/s in (\d+) s.*?for (\d+) s.*?in (\d+) s/u.exec(
    stem,
  );
  expect(data).not.toBeNull();
  const peak = Number(data?.[1]);
  const rise = Number(data?.[2]);
  const steady = Number(data?.[3]);
  const fall = Number(data?.[4]);
  if (info.project.name === 'webkit-iphone-13')
    await tapRise(page, canvas, rise, peak, rise + steady + fall);
  else {
    await canvas.press('Enter');
    await move(canvas, 'ArrowRight', rise);
    await move(canvas, 'ArrowUp', peak);
    await canvas.press('Enter');
  }
  await expect(
    page.getByText('Saved on this device.', { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  await context.setOffline(true);
  await page.reload();
  await expect(canvas).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: /1 segment\./u }),
  ).toBeVisible();
  await move(canvas, 'ArrowRight', rise);
  await move(canvas, 'ArrowUp', peak);
  await canvas.press('Enter');
  await move(canvas, 'ArrowRight', steady);
  await canvas.press('Enter');
  await canvas.press('Enter');
  await move(canvas, 'ArrowRight', fall);
  await move(canvas, 'ArrowDown', peak);
  await canvas.press('Enter');
  await expect(
    page.getByRole('status').filter({ hasText: /3 segments\./u }),
  ).toBeVisible();
  await axe(page);
  await canvas.scrollIntoViewIfNeeded();
  await info.attach('Velocity–time sketch', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(
    page.getByText('3 of 3 motion phases plotted correctly.'),
  ).toBeVisible();
  await page.getByText('View worked solution', { exact: true }).click();
  await expect(
    page.getByRole('img', { name: 'Velocity–time graph' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test('opens the three timed checkpoints with their question counts and budgets', async ({
  page,
}) => {
  await allowStudyAhead(page);
  await page.clock.setFixedTime(new Date('2026-12-03T00:00:00Z'));
  for (const [module, time, questions] of [
    ['m01', '18:00', 10],
    ['m02', '15:00', 6],
    ['m03', '15:00', 6],
  ] as const) {
    await page.goto(`/checkpoint/DE4101.${module}`);
    await page
      .getByRole('button', { name: 'Start checkpoint', exact: true })
      .click();
    await expect(page.getByRole('timer')).toHaveText(time);
    await expect(
      page.getByRole('button', { name: /^Question \d/u }),
    ).toHaveCount(questions);
    await expect(page.getByRole('button', { name: /hint/iu })).toHaveCount(0);
    await axe(page);
  }
});
