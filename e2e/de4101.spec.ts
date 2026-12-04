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

test('opens the five timed checkpoints with their question counts and budgets', async ({
  page,
}) => {
  await allowStudyAhead(page);
  await page.clock.setFixedTime(new Date('2026-12-03T00:00:00Z'));
  for (const [module, time, questions] of [
    ['m01', '18:00', 10],
    ['m02', '15:00', 6],
    ['m03', '15:00', 6],
    ['m04', '30:00', 6],
    ['m05', '20:00', 4],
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
    if (module === 'm04') {
      await expect(page.getByText(/· 15 marks$/u)).toBeVisible();
      await expect(
        page.getByRole('img', { name: 'Particle free-body diagram' }),
      ).toBeVisible();
      await expect(
        page.getByRole('img', { name: 'Simply supported beam' }),
      ).toBeVisible();
    }
    if (module === 'm05') {
      await expect(page.getByText(/· 10 marks$/u)).toBeVisible();
      await expect(
        page.getByRole('img', { name: 'Composite area' }),
      ).toBeVisible();
    }
    await axe(page);
  }
});

test('moves a beam load and opens the composite centroid example offline', async ({
  page,
  context,
}, info) => {
  await allowStudyAhead(page);
  await page.goto('/p/DE4101/m/m04/l/l06');
  await page
    .getByRole('figure', { name: /^Move the hoist/u })
    .scrollIntoViewIfNeeded();
  const slider = page.getByRole('slider', { name: 'Point load position' });
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    '1.5 m from the left end',
  );
  await slider.press('End');
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    '12 m from the left end',
  );
  await page.getByText('Show data table', { exact: true }).click();
  await expect(
    page.getByRole('rowheader', { name: 'Point load 1', exact: true }),
  ).toBeVisible();
  await axe(page);
  await slider.scrollIntoViewIfNeeded();
  await info.attach('Beam load visual', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  await context.setOffline(true);
  await page.goto('/p/DE4101/m/m05/l/l03');
  await expect(
    page.getByRole('heading', { name: 'Composite areas, holes and sections' }),
  ).toBeVisible();
  const example = page.getByRole('region', { name: 'Worked example' });
  await example.getByRole('figure').scrollIntoViewIfNeeded();
  const diagram = example.getByRole('img', {
    name: 'Composite area',
    exact: true,
  });
  await expect(diagram).toBeVisible();
  await diagram.scrollIntoViewIfNeeded();
  await axe(page);
  await info.attach('Composite centroid example offline', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test('draws and marks a free-body diagram from the knot', async ({ page }) => {
  await allowStudyAhead(page);
  await page.goto('/p/DE4101/m/m04/l/l03');
  await page
    .getByRole('link', { name: 'sketching a fresh free-body diagram' })
    .click();

  const grid = page.getByRole('button', {
    name: 'Draw on free-body sketch grid',
  });
  await expect(grid).toBeVisible();
  const stem = await page
    .getByText(/^Three taut cords hold a light knot/u)
    .innerText();
  const offsets = stem.includes('run right')
    ? [
        [1, 0],
        [-1, 1],
        [0, -1],
      ]
    : stem.includes('run straight up')
      ? [
          [0, 1],
          [-1, -1],
          [1, 0],
        ]
      : [
          [-1, 0],
          [1, -1],
          [0, 1],
        ];
  async function translate(x: number, y: number) {
    await move(grid, x < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(x));
    await move(grid, y < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(y));
  }
  for (const [x = 0, y = 0] of offsets) {
    await grid.press('Enter');
    await translate(x, y);
    await grid.press('Enter');
    await translate(-x, -y);
  }
  await expect(
    page.getByRole('status').filter({ hasText: /3 segments\./u }),
  ).toBeVisible();
  await axe(page);
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(page.getByText(/3 of 3 cord directions/u)).toBeVisible();
  await page.getByText('View worked solution', { exact: true }).click();
  await expect(
    page.getByRole('img', { name: 'Particle free-body diagram' }),
  ).toBeVisible();
});

test('runs and marks the virtual tensile test offline with a readable data table', async ({
  page,
  context,
}, info) => {
  await allowStudyAhead(page);
  await page.goto('/p/DE4101/m/m06/l/l04');
  await page
    .getByRole('heading', { name: 'Virtual tensile test' })
    .scrollIntoViewIfNeeded();
  const material = page.getByRole('combobox', { name: 'Material' });
  await expect(material).toHaveValue('steel');
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  await context.setOffline(true);
  await material.selectOption('aluminium');
  await page.getByRole('button', { name: 'Run next specimen' }).click();
  await expect(page.getByText(/^Trial 2 · Aluminium alloy/u)).toBeVisible();
  await page
    .getByRole('checkbox', { name: 'Convert to stress and strain' })
    .check();
  await page
    .getByRole('checkbox', { name: 'Magnify the early readings' })
    .check();
  await page.getByText('Show data table', { exact: true }).click();
  const table = page.getByRole('table', { name: 'Early measured readings' });
  await expect(table.getByRole('rowheader')).toHaveCount(12);
  await expect(
    table.getByRole('columnheader', { name: 'Engineering strain (%)' }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'Young’s modulus (GPa)' }).fill('0');
  await page.getByRole('button', { name: 'Check lab results' }).click();
  await expect(
    page.getByText(/Young’s modulus \(GPa\) Review your calculation/u),
  ).toBeVisible();
  await axe(page);
  await page
    .getByRole('img', { name: 'Measured engineering stress–strain curve' })
    .scrollIntoViewIfNeeded();
  await info.attach('Tensile lab and data table', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test('opens both five-item checkpoints and keeps manometer answers out of the figure', async ({
  page,
}) => {
  await allowStudyAhead(page);
  await page.clock.setFixedTime(new Date('2026-12-04T00:00:00Z'));
  for (const module of ['m06', 'm07']) {
    await page.goto(`/checkpoint/DE4101.${module}`);
    await page
      .getByRole('button', { name: 'Start checkpoint', exact: true })
      .click();
    await expect(page.getByRole('timer')).toHaveText('20:00');
    await expect(
      page.getByRole('button', { name: /^Question \d/u }),
    ).toHaveCount(5);
    await expect(page.getByRole('button', { name: /hint/iu })).toHaveCount(0);
    await expect(page.getByText(/· 10 marks$/u)).toBeVisible();
    await axe(page);
  }
  await page.goto(
    '/practice/DE4101.m07.l04?template=DE4101.m07.t.manometer-gas-bulb',
  );
  await expect(
    page.getByText(/local ambient pressure 101\.3 kPa/u),
  ).toBeVisible();
  const diagram = page.getByRole('img', { name: 'Gas bulb manometer' });
  await expect(diagram).toBeVisible();
  await expect(diagram).toHaveAccessibleDescription(
    /right level is .* above the left level/u,
  );
  await expect(diagram).not.toHaveAccessibleDescription(/kPa/u);
  await axe(page);
});

test('shows unevaluated beam hints and accessible Math mode keys', async ({
  page,
}, info) => {
  await allowStudyAhead(page);
  await page.goto(
    '/practice/DE4101.m04.l06?template=DE4101.m04.t.beam-overhang',
  );
  const first = page.getByRole('region', { name: 'Step 1', exact: true });
  for (const name of ['Show hint', 'Show next hint', 'Show next hint']) {
    await first.getByRole('button', { name, exact: true }).click();
  }
  const equation = first.locator('math annotation');
  await expect(equation).toContainText('R_A');
  await expect(equation).toContainText('kN');
  await expect(equation).toContainText('\\div');
  await expect(first.getByText('Worked solution', { exact: true })).toHaveCount(
    0,
  );

  const viewport = page.viewportSize();
  if (!viewport) throw new Error('Expected a configured browser viewport.');
  await page.setViewportSize({ width: 320, height: 844 });
  const hint = first.getByRole('region', { name: /Hint equation/u });
  await hint.focus();
  await expect(hint).toBeFocused();
  expect(
    await hint.evaluate((element) => element.getBoundingClientRect().right),
  ).toBeLessThanOrEqual(320);
  await page.setViewportSize(viewport);

  await page.goto(
    '/practice/DE4101.m02.l04?template=DE4101.m02.t.horizontal-launch',
  );
  await first.getByRole('textbox', { name: 'Answer', exact: true }).fill('1');
  await page.getByRole('button', { name: 'Check answers' }).click();
  await first.getByText('View worked solution', { exact: true }).click();
  const panel = first
    .locator('details')
    .filter({ has: page.getByText('On your fx-991ES PLUS', { exact: true }) })
    .last();
  const summary = panel.getByText('On your fx-991ES PLUS', { exact: true });
  if ((await panel.getAttribute('open')) === null) await summary.press('Enter');
  await expect(panel.getByText('Use Math mode (MthIO, MathO).')).toBeVisible();
  await expect(panel.locator('kbd').filter({ hasText: /^√■$/u })).toBeVisible();
  await expect(
    panel.locator('kbd').filter({ hasText: /^STO$/u }),
  ).toBeVisible();
  await expect(
    panel.locator('kbd').filter({ hasText: /^S⇔D$/u }),
  ).toBeVisible();
  const accessible = await panel.ariaSnapshot();
  expect(accessible).toContain('Press square root,');
  expect(accessible).toContain(
    'Shift, R C L, whose shifted function is store, A',
  );
  expect(accessible).toContain('press the S to D key for the decimal display');
  await axe(page);
  await page.evaluate(() => document.fonts.ready);
  await panel.evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
  });
  await info.attach('Math mode calculator steps', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
  }
});
