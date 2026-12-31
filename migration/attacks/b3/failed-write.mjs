// Writes that fail: 500 from the API, no connection, and a half-done answer. What does the page show and ask afterwards?
import { call, open, sleep, token } from './lib.mjs';
const site = await call('/websites', token, { name: 'b3-write', domain: 'b3.example.com' });
const board = await call('/boards', token, { type: 'mixed', name: 'b3-board', parameters: { rows: [] } });
const { browser, page, log } = await open();
const short = l => `${l.method} ${l.url.replaceAll(site.id, ':id').replaceAll(board.id, ':board').slice(0, 90)} ${l.failed ?? l.status ?? 'open'}`;
const fail = {
  500: r => r.fulfill({ status: 500, json: { error: { message: 'b3 server error', code: 'b3', status: 500 } } }),
  html502: r => r.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad gateway</html>' }),
  offline: r => r.abort('internetdisconnected'),
};
page.on('pageerror', e => console.log('  uncaught:', e.message.slice(0, 120)));
try {
  await page.goto(`/websites/${site.id}/settings`, { timeout: 120_000 });
  const name = page.locator('[data-test="input-name"] input, input[name="name"]').first();
  for (const kind of Object.keys(fail)) {
    await name.waitFor({ timeout: 60_000 });
    await sleep(2500);
    const only = r => (r.request().method() === 'POST' ? fail[kind](r) : r.continue());
    await page.route(`**/api/websites/${site.id}`, only);
    await name.fill(`b3-write ${kind}`);
    log.length = 0;
    await page.locator('[data-test="button-submit"]').first().click();
    await sleep(3000);
    const alert = await page.getByRole('alert').allInnerTexts();
    console.log(`website settings, ${kind}: field "${await name.inputValue()}" alert ${JSON.stringify(alert)}`, '| sent:', log.map(short).join(', '));
    await page.unroute(`**/api/websites/${site.id}`, only);
  }
  log.length = 0;
  await page.locator('[data-test="button-submit"]').first().click();
  await sleep(4000);
  const alert = await page.getByRole('alert').allInnerTexts();
  console.log(`website settings, saved: field "${await name.inputValue()}" alert ${JSON.stringify(alert)}`);
  for (const l of log) console.log('   ', short(l));
  console.log('  header:', (await page.locator('h1,h2').allInnerTexts()).join(' | ').slice(0, 150));

  // The board design page: is an unsaved row still there after a save that failed?
  await page.goto(`/boards/${board.id}/design`, { timeout: 120_000 });
  await sleep(5000);
  console.log('buttons:', (await page.getByRole('button').allInnerTexts()).filter(Boolean).slice(-8).join(' | '));
  await page.screenshot({ path: process.env.SHOT ?? 'node_modules/.cache/b3-board.png' });
} finally {
  await browser.close();
  await call(`/websites/${site.id}`, token, undefined, 'DELETE');
  await call(`/boards/${board.id}`, token, undefined, 'DELETE');
}
