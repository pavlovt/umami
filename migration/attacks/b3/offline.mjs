// The connection goes while a page loads, and comes back. The browser fires `offline` and `online`; nothing is clicked.
import { open, saas, sleep } from './lib.mjs';
const { browser, page, log } = await open();
const texts = async () => ({
  errors: await page.getByText(/Something went wrong/i).count(),
  views: await page.getByText('Views', { exact: true }).count(),
});
await page.goto('/websites', { timeout: 120_000 });
await sleep(4000);
let off = true;
const cut = r => (off ? r.abort('internetdisconnected') : r.continue());
await page.route('**/api/websites/**', cut);
await page.evaluate(() => {
  Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => window.__on ?? false });
  window.dispatchEvent(new Event('offline'));
});
await page.getByRole('link', { name: saas.name }).first().click();
await sleep(6000);
console.log('offline:', page.url().replace(saas.id, ':id'), JSON.stringify(await texts()), 'requests', log.filter(l => l.failed).length, 'text:', (await page.locator('main, body').last().innerText()).replace(/\s+/g, ' ').slice(-160));
off = false;
log.length = 0;
await page.evaluate(() => { window.__on = true; window.dispatchEvent(new Event('online')); });
await sleep(10000);
console.log('online for 10 s:', JSON.stringify(await texts()), 'requests', log.length);
// The same with a real loss of the connection, while the numbers of a page are on their way.
await page.unroute('**/api/websites/**', cut);
await page.goto('/websites');
await sleep(3000);
let gone;
const lost = new Promise(resolve => { gone = resolve; });
let real = true;
await page.route(/\/api\/websites\/[^/]+\/(stats|pageviews)/, async r => {
  if (!real) return r.continue();
  await lost;
  return r.abort('internetdisconnected');
});
await page.getByRole('link', { name: saas.name }).first().click();
await sleep(5000);
await page.evaluate(() => { window.__events = []; for (const e of ['offline', 'online']) window.addEventListener(e, () => window.__events.push(e)); });
await page.context().setOffline(true);
gone();
await sleep(3000);
real = false;
console.log('real, offline:', JSON.stringify(await texts()));
log.length = 0;
await page.context().setOffline(false);
await sleep(8000);
console.log('real, online for 8 s:', JSON.stringify(await texts()), 'requests', log.length, 'events', await page.evaluate(() => window.__events.join(',')));
await browser.close();
