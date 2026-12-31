// 401 from the API in the middle of a session, and then the session is good again.
import { open, saas, sleep } from './lib.mjs';
const { browser, page, log } = await open();
await page.goto('/websites', { timeout: 120_000 });
await sleep(4000);
let bad = true;
await page.route('**/api/**', r => (bad ? r.fulfill({ status: 401, json: { error: { message: 'Unauthorized', code: 'unauthorized', status: 401 } } }) : r.continue()));
const state = async () => `${page.url().replace(saas.id, ':id').replace(/^.*3100/, '')} views:${await page.getByText('Views', { exact: true }).count()} rows:${await page.getByRole('row').count()} errors:${await page.getByText(/went wrong|unauthori/i).count()}`;
const go = async path => { log.length = 0; await page.evaluate(p => window.next.router.push(p), path); await sleep(6000); console.log(bad ? '401' : 'good', path.replace(saas.id, ':id'), '->', await state(), '| requests', log.length, log.slice(0, 4).map(l => l.status).join(' ')); };
await go(`/websites/${saas.id}`);
await go('/links');
await go('/websites');
bad = false;
await go(`/websites/${saas.id}`);
await go('/links');
await browser.close();
