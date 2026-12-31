// Leaves pages while their GETs are under way, 10 times, and lists aborted requests and errors.
import { open, saas, sleep } from './lib.mjs';

const { browser, page, log, errors } = await open();
await page.route('**/api/websites/**', async route => {
  await sleep(300);
  await route.continue().catch(() => {});
});
const pages = ['', '/events', '/sessions', '/realtime', '/goals', '/settings'];
await page.goto(`/websites/${saas.id}`);
for (const p of pages) { await page.goto(`/websites/${saas.id}${p}`); await sleep(1500); } // compiled by the dev server
log.length = 0; errors.length = 0;
for (let i = 0; i < 18; i++) {
  await page.evaluate(u => window.next.router.push(u), `/websites/${saas.id}${pages[i % pages.length]}`);
  await sleep(120 + (i % 4) * 90);
}
await sleep(6000);
console.log('requests:', log.length, 'aborted:', log.filter(l => l.failed).length, 'without an end:', log.filter(l => !l.failed && !l.status).length);
console.log('at:', new URL(page.url()).pathname, '| alerts:', await page.getByRole('alert').count(), '| "went wrong":', await page.getByText(/something went wrong/i).count());
console.log('errors:', [...new Set(errors)].slice(0, 8));
await browser.close();
