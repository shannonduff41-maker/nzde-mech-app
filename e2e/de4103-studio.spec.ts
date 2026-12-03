import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { allowStudyAhead } from './study-ahead';

import type { Page } from '@playwright/test';

const root = '/p/DE4103';
const draft =
  'Subject: Help with the gauge trial\n\nKia ora Morgan,\n\nCould you approve a follow-up trial? I will share the results.\n\nNgā mihi,\nAlex';

async function checkAccessibility(page: Page) {
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
}

test('works through a team lesson, practice, checkpoint and studio self-assessment offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90_000);
  await allowStudyAhead(page);
  await page.goto(`${root}/m/m05/l/l01`);
  await expect(
    page.getByRole('heading', { name: 'Listening and questioning' }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: 'Practise a handover judgement' })
    .click();
  await page
    .getByRole('radio', { name: /^Summarise what you heard/u })
    .press('Space');
  await page.getByRole('button', { name: 'Check answers' }).click();
  await expect(
    page.getByText('1 / 1 marks', { exact: true }).first(),
  ).toBeVisible();

  await page.goto('/checkpoint/DE4103.m05');
  await page.getByRole('button', { name: 'Start checkpoint' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  for (const name of [
    /^Summarise what you heard/u,
    /^Point to both entries/u,
    /^Lee owns the comparison/u,
    /^Continue using agreed written notes/u,
    /^Confirm the shared purpose/u,
    /^Propose a comparable trial/u,
    /^Find the appropriate engagement relationship/u,
  ]) {
    await page.getByRole('radio', { name }).check();
    await page
      .getByRole('button', { name: 'Next question', exact: true })
      .click();
  }
  for (const [index, name] of [
    'Confirm the decision and available time',
    'Review the evidence and invite concerns',
    'Compare options using the criteria',
    'Confirm the action, owner and check-in',
  ].entries())
    await page
      .getByRole('combobox', {
        name: `Position ${String(index + 1)}`,
        exact: true,
      })
      .selectOption(name);
  await page
    .getByRole('button', { name: 'Submit checkpoint', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Confirm submission', exact: true })
    .click();
  await expect(
    page.getByText('Checkpoint passed', { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');

  await context.setOffline(true);
  await page.goto(root);
  await page.getByRole('link', { name: /Case files and completion/u }).click();
  await expect(
    page.getByRole('heading', { name: 'Paper completion' }),
  ).toBeVisible();
  await expect(page.getByText(/0 \/ 5 mastered/u)).toBeVisible();
  await expect(page.getByRole('link', { name: /Drip control/u })).toBeVisible();
  await expect(page.getByRole('link', { name: /Dividers/u })).toBeVisible();
  await page.getByRole('link', { name: 'A rack for shared gauges' }).click();
  await page
    .getByRole('link', { name: 'Email to the workshop manager' })
    .click();
  const editor = page.getByRole('textbox', { name: /Practice draft/u });
  await editor.fill(draft);
  await expect(
    page.getByText('Subject line · Found', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Top-band exemplar', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved on this device.' }),
  ).toBeVisible();
  await page.reload();
  await expect(editor).toHaveValue(draft);
  await page.getByRole('button', { name: 'Submit practice draft' }).click();
  await expect(editor).toHaveAttribute('readonly', '');
  await page.getByText('Top-band exemplar', { exact: true }).click();
  await expect(
    page.getByText(/Subject: Support for a follow-up trial/u),
  ).toBeVisible();
  await page.getByRole('radio', { name: /^Effective/u }).press('Space');
  await page.getByRole('button', { name: 'Save self-assessment' }).click();
  await expect(
    page.getByText('Saved band: Effective', { exact: true }),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.evaluate(() => document.fonts.ready);
  await info.attach('Studio editor and rubric', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page
    .getByRole('link', { name: 'Back to A rack for shared gauges' })
    .click();
  await expect(
    page.getByText(/Email to the workshop manager · Effective/u),
  ).toBeVisible();
});

test('records and deletes a blob without an HTTP request while offline', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    // Provide a deterministic microphone and recording event stream on both browser profiles.
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => {
          document.documentElement.dataset.microphone = 'requested';
          return Promise.resolve(new MediaStream());
        },
      },
    });
    class TestRecorder extends EventTarget {
      state = 'inactive';
      mimeType = 'audio/webm';
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.dispatchEvent(
          new MessageEvent('dataavailable', {
            data: new Blob(['test audio'], { type: this.mimeType }),
          }),
        );
        this.dispatchEvent(new Event('stop'));
      }
    }
    Object.defineProperty(window, 'MediaRecorder', {
      configurable: true,
      value: TestRecorder,
    });
  });
  await page.goto(`${root}/rehearsal`);
  const recorder = page.getByRole('region', { name: 'Rehearsal recorder' });
  const start = recorder.getByRole('button', { name: 'Start recording' });
  await expect(start).toBeDisabled();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe('activated');
  await expect(page.locator('html')).not.toHaveAttribute(
    'data-microphone',
    'requested',
  );
  await context.setOffline(true);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/u.test(request.url())) requests.push(request.url());
  });
  await recorder.getByRole('checkbox', { name: /I consent/u }).check();
  await start.click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-microphone',
    'requested',
  );
  await recorder.getByRole('button', { name: 'Stop recording' }).click();
  const audio = recorder.locator('audio');
  await expect(audio).toHaveAttribute('src', /^blob:/u);
  await recorder.getByRole('button', { name: 'Delete recording' }).click();
  await expect(audio).toHaveCount(0);
  await expect(recorder.getByRole('status')).toHaveText('Recording deleted.');
  expect(requests).toEqual([]);

  await page.getByRole('button', { name: 'Start timer' }).click();
  await expect(page.getByRole('timer')).not.toHaveText('0:00');
  await page.getByRole('button', { name: 'Pause timer' }).click();
  await page.getByRole('button', { name: 'Reset timer' }).click();
  await expect(page.getByRole('timer')).toHaveText('0:00');
  await page
    .getByRole('textbox', { name: /^What did you observe/u })
    .fill('I read the figure labels before stating the finding.');
  await page
    .getByRole('textbox', { name: /^What will you change/u })
    .fill('Lead with the finding and ask a listener to repeat it.');
  await page.getByRole('radio', { name: /^Developing/u }).check();
  await page
    .getByRole('button', { name: 'Save rehearsal self-review' })
    .click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved on this device.' }),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.getByRole('link', { name: 'Open the assessment studio' }).click();
  await expect(
    page.getByText('Complete one rehearsal self-review · Complete.'),
  ).toBeVisible();
});

test('uses the rehearsal fallback without a recorder', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'MediaRecorder');
  });
  await page.goto(`${root}/rehearsal`);
  await expect(page.getByText(/Audio recording is unavailable/u)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start timer' })).toBeEnabled();
});

test('prints a seeded source drawing and only the selected working grid', async ({
  page,
}, info) => {
  await allowStudyAhead(page);
  await page.goto(
    '/practice/DE4103.m03.l05?template=DE4103.m03.t.iso-to-ortho',
  );
  await page.getByRole('button', { name: 'Print / save as PDF' }).click();
  const dialog = page.getByRole('dialog', { name: 'Print / save as PDF' });
  const sheet = dialog.getByRole('article', {
    name: 'Printable practice sheet',
  });
  const grid = dialog.getByRole('combobox', { name: 'Working grid' });
  await expect(
    sheet.getByText('DE4103 · Technical Literacy · Diploma Mech'),
  ).toBeVisible();
  await expect(sheet.getByText(/^Printed \d+ \w+ \d{4}$/u)).toBeVisible();
  const drawing = sheet.getByRole('img', { name: /isometric/iu }).first();
  await expect(drawing).toBeVisible();
  await grid.selectOption('Lined');
  await expect(
    sheet.getByRole('img', { name: 'Lined working grid for 3 marks' }),
  ).toBeVisible();
  await grid.selectOption('Isometric');
  await checkAccessibility(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden();
  await expect(
    dialog.getByRole('button', { name: 'Open print dialogue' }),
  ).toBeHidden();
  await expect(
    sheet.getByRole('img', { name: 'Isometric working grid for 3 marks' }),
  ).toBeVisible();
  await expect(drawing).toBeVisible();
  await expect(
    sheet.getByRole('table', { name: /Cube heights/u }),
  ).toBeVisible();
  await info.attach('Print stylesheet and source drawing', {
    body: await page.screenshot({ scale: 'css' }),
    contentType: 'image/png',
  });
  await page.emulateMedia({ media: 'screen' });
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Print / save as PDF' }),
  ).toBeFocused();
});
