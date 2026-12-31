// A write is under way, its dialog is closed and the user goes to another page: what happens when the
// answer comes? The DELETE is answered here and never reaches the server.
// node migration/attacks/b1/unmount-write.mjs   (BASE_URL=... for another server)
import { open, saas, sleep } from './lib.mjs';

const { browser, page, log, errors } = await open();
await page.route(`**/api/websites/${saas.id}`, async route => {
  if (route.request().method() !== 'DELETE') return route.continue();
  await sleep(5000);
  await route.fulfill({ json: { ok: true } });
});
await page.goto(`/websites/${saas.id}/settings`);
await page.locator('[data-test="button-delete"]').click();
const dialog = page.getByRole('dialog').last();
await dialog.getByRole('textbox').fill('DELETE');
await dialog.getByRole('button', { name: 'Delete' }).last().click();
await sleep(500);
console.log('DELETE sent:', log.some(l => l.method === 'DELETE'));
await dialog.getByRole('button', { name: 'Cancel' }).click();
await sleep(500);
console.log('dialogs open after Cancel:', await page.getByRole('dialog').count());
// A client side navigation, as a link of the side bar.
await page.evaluate(() => window.next.router.push('/links'));
await page.waitForURL('**/links');
console.log('user is on:', new URL(page.url()).pathname);
const from = log.length;
await sleep(9000);
console.log('after the answer:', new URL(page.url()).pathname);
console.log('requests after the navigation:', log.slice(from).map(l => `${l.method} ${l.url.slice(0, 80)}`));
console.log('errors:', [...new Set(errors)]);
await browser.close();
