import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const url = '/p/DE0000/m/m01/l/l01';
const title = 'Speed and distance along a straight track';

test('renders the full lesson and exposes MathML, diagram controls and the glossary', async ({
  page,
}, testInfo) => {
  await page.goto(url);
  await expect(
    page.getByRole('heading', { level: 1, name: title }),
  ).toBeVisible();
  for (const name of [
    'Why it matters',
    'Worked example',
    'Check your understanding',
    'Common mistake',
    'Key point',
    'Further reading',
  ])
    await expect(
      page.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  const formula = page.getByRole('region', { name: 'Formula and symbols' });
  await expect(formula.getByRole('math')).toHaveCount(1);
  await expect(formula.getByRole('math')).toHaveJSProperty(
    'namespaceURI',
    'http://www.w3.org/1998/Math/MathML',
  );
  await expect(
    formula.getByRole('table', { name: 'Symbols and units' }),
  ).toBeVisible();
  await expect(
    formula.getByRole('row', { name: 'a Acceleration m/s²' }),
  ).toBeVisible();
  await page.getByRole('figure').scrollIntoViewIfNeeded();
  await expect(
    page.getByRole('img', { name: /velocity|speed/i }),
  ).toBeVisible();
  await expect(
    page.getByText('Science and Mathematics for Engineering'),
  ).toBeVisible();
  const term = page.getByRole('button', { name: 'displacement' });
  const definition = page.getByRole('tooltip');
  if (testInfo.project.use.isMobile) await term.tap();
  else await term.focus();
  await expect(definition).toHaveText('The signed change in position.');
  await expect(term).toHaveAccessibleDescription(
    'The signed change in position.',
  );
  if (testInfo.project.use.isMobile) await term.tap();
  else await page.keyboard.press('Escape');
  await expect(definition).toBeHidden();

  const check = page.getByRole('region', { name: 'Check your understanding' });
  await check.getByRole('button', { name: 'Start check' }).click();
  await expect(
    check.getByRole('heading', { name: 'Question 1 of 1' }),
  ).toBeFocused();
  await check.getByRole('radio', { name: 'Acceleration' }).check();
  await check.getByRole('button', { name: 'Mark answer' }).click();
  await expect(check.getByRole('status')).toContainText('0 / 1 marks');
  await check.getByRole('radio', { name: 'Distance travelled' }).check();
  await check.getByRole('button', { name: 'Mark answer' }).click();
  await expect(check.getByRole('status')).toContainText('1 / 1 marks');
  await page.goto('/p/DE0000/m/m01/l/l02');
  await check.getByRole('button', { name: 'Start check' }).click();
  await expect(
    check.getByRole('heading', { name: 'Question 1 of 2' }),
  ).toBeFocused();
  await check.getByRole('button', { name: 'Show hint' }).click();
  await expect(
    check.getByText(/How much does the velocity change/),
  ).toBeVisible();
  const mark = check.getByRole('button', { name: 'Mark answer' });
  await mark.focus();
  await page.keyboard.press('Enter');
  await expect(check.getByRole('status')).toContainText('0 / 1 marks');
  await expect(mark).toBeFocused();
  await check.getByRole('button', { name: 'Next question' }).click();
  await expect(
    check.getByRole('heading', { name: 'Question 2 of 2' }),
  ).toBeFocused();
  const answer = check.getByRole('textbox', { name: 'Answer with unit' });
  await answer.fill('1.00e0 m/s^2');
  await mark.click();
  const status = check.getByRole('status');
  await expect(status).toContainText(/\d \/ 1 marks/u);
  const marking = await status.innerText();
  await page.reload();
  await check.getByRole('button', { name: 'Start check' }).click();
  await expect(
    check.getByRole('heading', { name: 'Question 2 of 2' }),
  ).toBeFocused();
  await expect(answer).toHaveValue('1.00e0 m/s^2');
  await expect(status).toHaveText(marking, { useInnerText: true });

  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
});

test('restores completion, scrolling, notes, bookmarks and the problem draft across reloads', async ({
  page,
  context,
  baseURL,
}) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== baseURL) external.push(request.url());
  });
  await page.goto(url);
  const bookmark = page.getByRole('button', { name: 'Bookmark lesson' });
  await bookmark.click();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await page.getByText('Your notes', { exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Lesson notes' })
    .fill('Compare the gradient with the area.');
  const complete = page.getByRole('button', { name: 'Mark lesson complete' });
  await complete.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Completed', exact: true }),
  ).toBeFocused();
  await expect(
    page.getByText('Lesson complete', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Report a problem' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report a problem' });
  await dialog
    .getByRole('textbox', { name: 'What needs correcting?' })
    .fill('Clarify what the slope tells us.');
  await expect(dialog.getByRole('status')).toHaveText(
    'Draft saved on this device.',
  );
  await dialog.getByRole('button', { name: 'Close' }).click();

  await page.evaluate(() => {
    const panel = document.querySelector('[data-study-scroll]');
    const scroll =
      panel && getComputedStyle(panel).overflowY === 'auto' ? panel : window;
    scroll.scrollTo(0, 640);
  });
  const readScroll = () =>
    page.evaluate(() => {
      const panel = document.querySelector('[data-study-scroll]');
      return panel && getComputedStyle(panel).overflowY === 'auto'
        ? panel.scrollTop
        : window.scrollY;
    });
  await expect.poll(readScroll).toBeGreaterThan(600);
  // Wait for the debounced write to reach IndexedDB before exercising reload restoration.
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const open = indexedDB.open('diploma-mech');
          open.onsuccess = () => {
            resolve(open.result);
          };
          open.onerror = () => {
            reject(open.error ?? new Error('Could not open study storage.'));
          };
        });
        try {
          return await new Promise<number>((resolve, reject) => {
            const read = db
              .transaction('lessonProgress')
              .objectStore('lessonProgress')
              .get('DE0000.m01.l01');
            read.onsuccess = () => {
              const row: unknown = read.result;
              resolve(
                row &&
                  typeof row === 'object' &&
                  'scrollPosition' in row &&
                  typeof row.scrollPosition === 'number'
                  ? row.scrollPosition
                  : 0,
              );
            };
            read.onerror = () => {
              reject(
                read.error ?? new Error('Could not read lesson progress.'),
              );
            };
          });
        } finally {
          db.close();
        }
      }),
    )
    .toBeGreaterThan(600);

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: 'Completed', exact: true }),
  ).toBeDisabled();
  await expect.poll(readScroll).toBeGreaterThan(600);
  await page.getByText('Your notes', { exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Lesson notes' })).toHaveValue(
    'Compare the gradient with the area.',
  );
  await page.getByRole('button', { name: 'Report a problem' }).click();
  await expect(
    dialog.getByRole('textbox', { name: 'What needs correcting?' }),
  ).toHaveValue('Clarify what the slope tells us.');
  await dialog.getByRole('button', { name: 'Close' }).click();

  const navigation = page.getByRole('navigation', {
    name: 'Lesson navigation',
  });
  await navigation
    .getByRole('link', { name: /Next: Calculating acceleration/ })
    .click();
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Calculating acceleration',
    }),
  ).toBeVisible();
  await navigation
    .getByRole('link', { name: /Previous: Speed and distance/ })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: title }),
  ).toBeVisible();
  expect(external).toEqual([]);
});

test('measures reading width and records lesson screenshots', async ({
  page,
}, testInfo) => {
  await page.goto(url);
  await expect(
    page.getByRole('heading', { level: 1, name: title }),
  ).toBeVisible();
  if (!testInfo.project.use.isMobile)
    await expect(
      page.getByRole('img', { name: /velocity|speed/i }),
    ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const prose = page.getByText(/^Take forwards as positive/);
  if (!testInfo.project.use.isMobile) {
    const characters = await prose.evaluate((element) => {
      const width = element.getBoundingClientRect().width;
      const probe = document.createElement('span');
      probe.style.display = 'inline-block';
      probe.style.inlineSize = '1ch';
      element.append(probe);
      const character = probe.getBoundingClientRect().width;
      probe.remove();
      return width / character;
    });
    expect(characters).toBeGreaterThanOrEqual(60);
    expect(characters).toBeLessThanOrEqual(75);
    await testInfo.attach('Measured desktop line width', {
      body: String(characters),
      contentType: 'text/plain',
    });
  }
  const screenshot = testInfo.outputPath('lesson.png');
  await page.screenshot({ path: screenshot, scale: 'css' });
  await testInfo.attach('Lesson viewport', {
    path: screenshot,
    contentType: 'image/png',
  });
});
