import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const options = {
  apa: [
    'Te Rito, H.',
    '(2022).',
    'Workshop storage trials',
    '(2nd ed.).',
    'Fern Press.',
  ],
  ieee: [
    '[2]',
    'A. Keane,',
    'Cart Trials for Small Workshops,',
    '2nd ed.',
    'Dunedin, New Zealand:',
    'Kōwhai Press,',
    '2021.',
  ],
};

async function accessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations).toEqual([]);
}

async function order(page: Page, fields: string[], label = 'Position') {
  for (const [index, item] of fields.entries())
    await page
      .getByRole('combobox', {
        name: `${label} ${String(index + 1)}`,
        exact: true,
      })
      .selectOption(item);
}

async function radio(page: Page, name: string) {
  await page.getByRole('radio', { name, exact: true }).check();
}

async function check(page: Page, name: string | RegExp) {
  await page.getByRole('checkbox', { name, exact: true }).check();
}

async function next(page: Page) {
  await page
    .getByRole('button', { name: 'Next question', exact: true })
    .click();
}

async function start(page: Page, module: string, minutes: string) {
  await page.clock.setFixedTime(new Date('2026-11-28T00:00:00Z'));
  await page.goto(`/checkpoint/DE4103.${module}`);
  await page
    .getByRole('button', { name: 'Start checkpoint', exact: true })
    .click();
  await expect(page.getByRole('timer')).toHaveText(minutes);
  await expect(
    page.getByRole('button', { name: /hint|calculator/iu }),
  ).toHaveCount(0);
}

async function pass(page: Page) {
  await page
    .getByRole('button', { name: 'Submit checkpoint', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Confirm submission', exact: true })
    .click();
  await expect(
    page.getByText('Checkpoint passed', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('100%', { exact: false }).first()).toBeVisible();
}

async function fillSpecSheet(page: Page) {
  const stem = await page
    .getByText(/Fictional bench module, revision B/u)
    .innerText();
  const read = (unit: string) => {
    const match = stem.match(
      new RegExp(`([0-9][0-9\\u2009\\u202f ]*) ${unit}\\b`, 'u'),
    );
    expect(match?.[1]).toBeTruthy();
    return Number(match?.[1]?.replace(/\s/gu, '')) / 1000;
  };
  const values = [read('N'), read('W'), read('g')];
  const fields = page.getByRole('textbox', { name: 'Answer', exact: true });
  const units = page.getByRole('textbox', { name: 'Unit', exact: true });
  for (const [index, unit] of ['kN', 'kW', 'kg'].entries()) {
    await fields.nth(index).fill(String(values[index]));
    await units.nth(index).fill(unit);
  }
  await fields.nth(3).fill('IP54');
}

async function fillMatrix(page: Page) {
  const stem = await page
    .getByText(/Relative weights for access, setup and upkeep/u)
    .innerText();
  const weights =
    /upkeep are (\d+), (\d+) and (\d+)\./u.exec(stem)?.slice(1).map(Number) ??
    [];
  expect(weights).toHaveLength(3);
  const denominator = weights.reduce((sum, value) => sum + value, 0);
  const scores = ['A', 'B', 'C'].map((letter) => {
    const pattern = new RegExp(`${letter} has (\\d+), (\\d+), (\\d+)`, 'u');
    const scores = pattern.exec(stem)?.slice(1).map(Number) ?? [];
    expect(scores).toHaveLength(3);
    return scores.reduce(
      (sum, score, index) => sum + score * (weights[index] ?? 0),
      0,
    );
  });
  const answers = [
    ...weights.map((weight) => String(weight / denominator)),
    ...scores.map((score) => (score / denominator).toPrecision(3)),
    String(scores.indexOf(Math.max(...scores)) + 1),
  ];
  const fields = page.getByRole('textbox', { name: 'Answer', exact: true });
  for (const [index, value] of answers.entries())
    await fields.nth(index).fill(value);
}

test('passes both DE4103 checkpoints through the normal mastery gate', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await page.goto('/p/DE4103/m/m02');
  await expect(page.getByText(/Pass the .*checkpoint/u).first()).toBeVisible();

  await start(page, 'm01', '15:00');
  await radio(page, 'The standard for the relevant test');
  await next(page);
  await radio(
    page,
    'A test of marker removal on painted steel with a methods section',
  );
  await next(page);
  await check(
    page,
    'Find an independent trial on the same models under comparable conditions',
  );
  await check(page, 'Check the publication date and exact model revisions');
  await next(page);
  await fillSpecSheet(page);
  await next(page);
  await radio(
    page,
    'Morning issue of shared gauges delays setup. Improve access while retaining the existing floor area.',
  );
  await next(page);
  await radio(
    page,
    'Lowest median retrieval time in seconds using the same kit and starting position',
  );
  await next(page);
  await fillMatrix(page);
  await accessibility(page);
  await next(page);
  await order(page, options.apa, 'Field');
  await next(page);
  await order(page, options.ieee, 'Field');
  await next(page);
  await radio(
    page,
    'Rangi’s trial (2021) supports resistance to spray at the front only. The rear seam was outside the test area.',
  );
  await pass(page);

  await page.goto('/p/DE4103/m/m02/l/l02');
  await page
    .getByRole('link', { name: 'the writing drill', exact: true })
    .click();
  const draft = page.getByRole('textbox', {
    name: 'Practice draft',
    exact: true,
  });
  await draft.fill(
    'Subject: Approval for a trial\n\nKia ora Maia,\n\nCould you approve the tray trial? I will send the results.\n\nNgā mihi,\nAri',
  );
  await expect(
    page.getByText('Saved on this device.', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(draft).toHaveValue(/Could you approve/u);
  await page.getByText('Check email structure', { exact: true }).click();
  await expect(
    page.getByText('Purpose signal in the first two body sentences · Found', {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Compare my draft' }).click();
  await check(page, 'Uses a specific subject line and an appropriate greeting');
  await accessibility(page);
  await page.evaluate(() => document.fonts.ready);
  await info.attach('Writing drill at project viewport', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });

  await start(page, 'm02', '20:00');
  await radio(
    page,
    'The decision sought, the bench time and the expected benefit',
  );
  await next(page);
  await order(page, [
    'Subject: Bench trial approval',
    'Kia ora Moana,',
    'Could you approve use of the test bench for a label trial?',
    'The crew will record retrieval times for both layouts.',
    'Ngā mihi, Ari',
  ]);
  await next(page);
  await page
    .getByRole('combobox', { name: 'Ingress', exact: true })
    .selectOption('Water or dust getting in');
  await page
    .getByRole('combobox', { name: 'Downtime', exact: true })
    .selectOption('Time when the equipment cannot be used');
  await page
    .getByRole('combobox', { name: 'Verification', exact: true })
    .selectOption('A check against a stated requirement');
  await next(page);
  await check(page, /Parts Desk, Puriri Tools/u);
  await check(page, /^Dear .*,$/u);
  await check(page, 'Please confirm which latch fits the revision C cover.');
  await next(page);
  await order(page, [
    'Introduction',
    'Evaluation of options',
    'Conclusion',
    'Recommendation',
  ]);
  await next(page);
  await radio(
    page,
    'Use the same test and criteria for all three, or flag the missing evidence',
  );
  await next(page);
  await radio(
    page,
    'Trial Cart B in the packing room before buying more, and check wet-floor performance first.',
  );
  await next(page);
  await radio(
    page,
    'Figure 2. Median retrieval time by tool layout in the matched-kit trial.',
  );
  await next(page);
  await radio(page, '25 kN');
  await next(page);
  await radio(page, 'Measure the width / Record the times / Check the results');
  await next(page);
  await radio(page, 'The crew inspected the latch.');
  await next(page);
  for (const line of [
    /^The tray had a mass of /u,
    /^The check took \d+s\.$/u,
    'The labelled tray is shown in Figure 3.',
    'Both layouts was tested by the same crew.',
    'The room was at 20°C.',
  ])
    await check(page, line);
  await accessibility(page);
  await pass(page);
});

test('marks individual citation fields and reloads the lesson offline', async ({
  page,
  context,
}, info) => {
  const route = '/p/DE4103/m/m01/l/l08';
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script')
      scripts.push(new URL(request.url()).pathname);
  });
  await page.goto(route);
  await expect(
    page.getByRole('heading', {
      name: 'Referencing APA 7 and IEEE',
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Further reading', exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  const loadedMath = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .some(({ name }) =>
        /\/assets\/math-[^/]+\.js$/u.test(new URL(name).pathname),
      ),
  );
  expect(loadedMath).toBe(false);
  expect(
    scripts.some((path) =>
      /\/(?:l01-freehand-sketching-|l02-isometric-|l05-choosing-views-|ortho-views-|iso-grid-|voxel-projection-)/u.test(
        path,
      ),
    ),
  ).toBe(false);

  await accessibility(page);
  await context.setOffline(true);
  await page.reload();
  await page.goto(
    '/practice/DE4103.m01.l08?template=DE4103.m01.t.ref-build-apa',
  );
  await expect(
    page.getByRole('heading', {
      name: 'Build an APA 7 book reference',
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Field 3', exact: true })
    .selectOption('Workshop storage trials');
  await page
    .getByRole('combobox', { name: 'Field 4', exact: true })
    .selectOption('Fern Press.');
  await page
    .getByRole('button', { name: 'Check answers', exact: true })
    .click();
  await expect(
    page.getByText('Field 1 · unanswered.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Field 3 · correct.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Field 4 · check placement.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('1 / 5 marks', { exact: true }).first(),
  ).toBeVisible();
  await accessibility(page);
  await page.evaluate(() => document.fonts.ready);
  await info.attach('APA fields at project viewport', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);

  await page.goto('/p/DE4103/m/m01/l/l07');
  const matrix = page.getByRole('region', { name: 'Try a complete matrix' });
  await matrix
    .getByRole('button', { name: 'Start check', exact: true })
    .click();
  const stem = await matrix
    .getByText(/Relative weights for access, setup and upkeep/u)
    .innerText();
  const [, access = '0', setup = '0', upkeep = '0'] =
    /upkeep are (\d+), (\d+) and (\d+)\./u.exec(stem) ?? [];
  const sum = Number(access) + Number(setup) + Number(upkeep);
  expect(sum).toBeGreaterThan(0);
  await matrix
    .getByRole('textbox', { name: 'Answer', exact: true })
    .first()
    .fill(String(Number(access) / sum));
  await matrix
    .getByRole('button', { name: 'Mark answer', exact: true })
    .click();
  await expect(matrix.getByText('1 / 7 marks', { exact: true })).toBeVisible();
});
