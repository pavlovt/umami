// Admin > Security: the switch does not move until the write is done, so it is pressed again. The first write succeeds, the second fails sooner.
// Every request of /2fa and /admin/2fa is answered here: nothing on the server changes.
import { open, sleep } from './lib.mjs';
const { browser, page, log } = await open();
let required = false;
let posts = 0;
await page.route(/\/api\/(admin\/)?2fa\//, async route => {
  const r = route.request();
  if (r.method() === 'GET') {
    return route.fulfill({ json: { isConfigured: true, globalRequired: required, isEnabled: true, enabled: true } });
  }
  if (++posts === 1) {
    await sleep(3000);
    required = true;
    return route.fulfill({ json: { ok: true } });
  }
  await sleep(500);
  return route.fulfill({ status: 500, json: { error: { message: 'no', status: 500 } } });
});
await page.goto('/admin/security', { timeout: 120_000 });
const toggle = page.getByRole('switch').first();
await toggle.waitFor({ state: 'attached', timeout: 60_000 });
await sleep(2000);
log.length = 0;
const press = () => toggle.click({ force: true });
await press(); await sleep(800); await press();
await sleep(6000);
console.log('server: required =', required, '| switch shown on:', await toggle.isChecked());
console.log(log.map(l => `${l.method} ${l.url} ${l.status}`).join('\n'));
await browser.close();
