// The date range, a filter and the website are changed faster than the answers come, and the answers come in the wrong order.
import { blog, open, saas, sleep } from './lib.mjs';
const { browser, page, log } = await open();
const shown = async label =>
  page.getByText(label, { exact: true }).first().locator('xpath=ancestor::*[2]').locator('div[title]').first()
    .getAttribute('title', { timeout: 3000 }).catch(() => null);
const answers = new Map();
let slow = [];
await page.route(/\/api\/websites\/[^/]+\/(stats|pageviews|metrics)/, async route => {
  const answer = await route.fetch();
  const body = await answer.text();
  answers.set(route.request().url(), body);
  const url = route.request().url();
  if (url.includes('/stats')) await sleep(slow.shift() ?? 0);
  await route.fulfill({ response: answer, body }).catch(() => {});
});
async function settle(what, fixed) {
  await sleep(11000);
  const stats = log.filter(l => /\/stats/.test(l.url));
  const last = stats.at(-1);
  const body = JSON.parse(answers.get(last.r.url()));
  const expected = fixed ?? body.pageviews?.value ?? body.pageviews;
  const got = await shown('Views');
  console.log(`${what}: ${stats.length} stats requests (${stats.map(l => l.failed ? 'aborted' : l.status).join(' ')}), last answer ${expected}, shown ${got} ${String(expected) === got ? 'OK' : 'WRONG'}`);
  log.length = 0;
}
async function pick(name) {
  await page.locator('button').filter({ hasText: /Last|Today|This|Yesterday/ }).last().click();
  await page.getByRole('option', { name, exact: true }).click();
}
await page.goto(`/websites/${saas.id}`, { timeout: 120_000 });
await settle('first load');
const first = Number(await shown('Views'));
slow = [8000, 4000, 0];
await pick('Last 7 days'); await sleep(300); await pick('Last 30 days'); await sleep(300); await pick('Today');
await settle('range 8 s, 4 s, 0 s');
// Back to a range whose first request was left: is it kept, asked again, or stuck?
slow = [5000];
await pick('Last 90 days'); await sleep(400); await pick('Today'); await sleep(400); await pick('Last 90 days');
await settle('A, B, A with A slow');
slow = [6000, 0];
for (const site of [blog, saas]) {
  await page.evaluate(id => window.next.router.push(`/websites/${id}`), site.id);
  await sleep(1500);
}
await settle('website and back (kept answer of the default range)', first);
slow = [7000, 0];
for (const q of ['path=eq./pricing', 'path=eq./']) {
  await page.evaluate(([id, q]) => window.next.router.push(`/websites/${id}?${q}`), [saas.id, q]);
  await sleep(900);
}
await settle('filter A then B');
await browser.close();
