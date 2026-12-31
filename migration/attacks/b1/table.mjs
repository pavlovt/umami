// The events table with ROWS rows (10,000 unless said otherwise), given by a mock of the route: how long
// from the answer to the rows on the screen, how long an unrelated render takes, how many requests.
// node migration/attacks/b1/table.mjs [rows] [runs]   (BASE_URL=... for another server)
import { call, counts, open, saas, sleep, token } from './lib.mjs';

const rows = Number(process.argv[2] ?? 10_000);
const runs = Number(process.argv[3] ?? 3);
const now = Date.now();
const real = await call(
  `/websites/${saas.id}/events?startAt=${now - 90 * 864e5}&endAt=${now}&page=1&pageSize=5`, token);
if (!real.data?.length) throw new Error('no seeded events');
const data = Array.from({ length: rows }, (_, i) => ({
  ...real.data[i % real.data.length], id: `row-${i}`, urlPath: `/page-${i}`,
}));
const { browser, page, log, errors } = await open();
let answered = 0;
await page.route(`**/api/websites/${saas.id}/events?**`, async route => {
  await route.fulfill({ json: { ...real, data, count: rows, pageSize: rows } });
  answered++;
});
await page.addInitScript(() => {
  window.long = [];
  new PerformanceObserver(l => l.getEntries().forEach(e => window.long.push(e.duration)))
    .observe({ type: 'longtask', buffered: true });
});
const shown = n => page.waitForFunction(
  n => document.querySelectorAll('[role=row], tr').length >= n, n, { timeout: 400_000, polling: 200 });
const long = () => page.evaluate(() => {
  const all = window.long.splice(0);
  return { tasks: all.length, sum: Math.round(all.reduce((a, b) => a + b, 0)), max: Math.round(Math.max(0, ...all)) };
});
await page.goto(`/websites/${saas.id}/events?date=90day`); // compiles
await sleep(5000);
const tab = name => page.getByRole('tab', { name, exact: true });
await tab('Activity').click();
await shown(rows); await sleep(1500);
for (let i = 0; i < runs; i++) {
  await tab('Chart').click(); await sleep(1000);
  await page.reload(); await sleep(4000); // an empty cache, on the tab without the table
  await long(); log.length = 0; answered = 0;
  const t = Date.now();
  await tab('Activity').click();
  await shown(rows);
  const time = Date.now() - t;
  await sleep(1500);
  const first = await long();
  const asked = counts(log, true);
  log.length = 0;
  // Typing in the search box: a state of DataGrid and no new rows (the wait is 600 ms).
  const t2 = Date.now();
  await page.getByPlaceholder(/search/i).first().pressSequentially('abc', { delay: 100 });
  const typed = Date.now() - t2;
  await sleep(3000);
  const typing = await long();
  console.log(JSON.stringify({ run: i, rows, time, first, typed, typing, asked: Object.values(asked).reduce((a, b) => a + b, 0), events: answered, afterTyping: log.map(l => l.url.replace(/startAt=\d+&endAt=\d+/, '…').slice(-110)) }));
}
console.log('errors:', [...new Set(errors)].map(e => e.slice(0, 160)));
await browser.close();
