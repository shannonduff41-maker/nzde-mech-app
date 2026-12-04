/** Keep navigation cold by clearing local progress before each URL. */
module.exports = async function prepareStudy(browser, { url }) {
  const target = new URL(url);
  const page = await browser.newPage();
  try {
    const session = await page.createCDPSession();
    await session.send('Storage.clearDataForOrigin', {
      origin: target.origin,
      storageTypes: 'indexeddb',
    });
  } finally {
    await page.close();
  }
};
