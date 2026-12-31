// Realtime asks every 10 s. What if an answer takes 12 s? And if one answer fails?
import { open, saas, sleep } from './lib.mjs';
const delay = Number(process.argv[2] ?? 12000);
const { browser, page, log } = await open();
await page.goto('/websites'); // the dev server is warm
await page.route('**/api/realtime/**', async route => {
  await sleep(delay);
  await route.continue().catch(() => {});
});
await page.goto(`/websites/${saas.id}/realtime`);
const t0 = Date.now();
for (let i = 0; i < 9; i++) {
  await sleep(6000);
  const views = await page.getByText('Views', { exact: true }).count();
  const rt = log.filter(l => l.url.startsWith('/realtime'));
  console.log(`${Math.round((Date.now() - t0) / 1000)}s`, 'shown:', views > 0, 'requests:', rt.map(l => l.failed ?? l.status ?? 'open').join(' '));
}
await browser.close();
