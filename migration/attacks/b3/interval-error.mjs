// Realtime: the second answer fails (500), the third is good.
import { open, saas, sleep } from './lib.mjs';
const { browser, page, log } = await open();
let n = 0;
await page.route('**/api/realtime/**', r => (++n === 2 ? r.fulfill({ status: 500, json: { error: { message: 'no', status: 500 } } }) : r.continue()));
await page.goto(`/websites/${saas.id}/realtime`, { timeout: 120_000 });
for (let i = 0; i < 6; i++) {
  await sleep(5000);
  console.log(`${(i + 1) * 5}s requests ${n}, content: ${await page.getByText('Views', { exact: true }).count() > 0}, error: ${await page.getByText(/went wrong/i).count() > 0}`);
}
await browser.close();
