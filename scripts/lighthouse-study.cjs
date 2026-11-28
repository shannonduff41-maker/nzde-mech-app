/** Keep navigation cold and unlock the drawing lesson through the normal local preference. */
module.exports = async function prepareStudy(browser, { url }) {
  const target = new URL(url);
  const page = await browser.newPage();
  try {
    const session = await page.createCDPSession();
    await session.send('Storage.clearDataForOrigin', {
      origin: target.origin,
      storageTypes: 'indexeddb',
    });
    if (target.pathname !== '/p/DE4103/m/m03/l/l01') return;

    await page.goto(new URL('/settings', target).href);
    const preference = await page.waitForSelector(
      '#study-settings-heading + label input[type="checkbox"]',
    );
    await preference.focus();
    await page.keyboard.press('Space');
    await page.waitForFunction(() =>
      [...globalThis.document.querySelectorAll('[role="status"]')].some(
        (status) => status.textContent?.trim() === 'Study settings saved.',
      ),
    );
  } finally {
    await page.close();
  }
};
