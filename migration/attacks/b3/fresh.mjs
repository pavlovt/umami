// A write, and what the page shows then: also when a read from before the write answers after it.
import { call, open, sleep, token } from './lib.mjs';
const { browser, page, log } = await open();
const wipe = async () => {
  for (const kind of ['websites', 'boards', 'links']) {
    for (const one of (await call(`/${kind}?pageSize=200`, token)).data) {
      if (one.name.startsWith('b3-fresh')) await call(`/${kind}/${one.id}`, token, undefined, 'DELETE');
    }
  }
};
await wipe();
const list = l => l.map(x => `${x.method} ${x.url.split('?')[0].replace(/[0-9a-f-]{36}/g, ':id')} ${x.failed ? 'aborted' : x.status ?? 'open'}`).join(', ');
try {
  // The list of websites is read before the write; its (old) answer is held for 8 s.
  let hold = true;
  await page.route(/\/api\/users\/[^/]+\/websites|\/api\/websites\?/, async route => {
    if (!hold || route.request().method() !== 'GET') return route.continue();
    const answer = await route.fetch();
    await sleep(8000);
    await route.fulfill({ response: answer }).catch(() => {});
  });
  await page.goto('/websites', { timeout: 120_000 });
  await page.getByRole('button', { name: 'Add website' }).click();
  await page.locator('[data-test="input-name"] input, input[name="name"]').first().fill('b3-fresh one');
  await page.locator('[data-test="input-domain"] input, input[name="domain"]').first().fill('b3.example.com');
  hold = false;
  await page.locator('[data-test="button-submit"]').first().click();
  await sleep(2500);
  console.log('2.5 s after the write, row:', await page.getByRole('row').filter({ hasText: 'b3-fresh one' }).count(), '|', list(log.slice(-5)));
  await sleep(9000);
  console.log('after the old answer came, row:', await page.getByRole('row').filter({ hasText: 'b3-fresh one' }).count());
  // Renamed in the settings; then the list, the header and the website select, all within the 60 s.
  await page.getByRole('link', { name: 'b3-fresh one' }).first().click();
  await page.waitForURL(/websites\/[0-9a-f-]{36}/);
  const id = page.url().match(/[0-9a-f-]{36}/)[0];
  await sleep(3000);
  await page.evaluate(i => window.next.router.push(`/websites/${i}/settings`), id);
  const name = page.locator('[data-test="input-name"] input, input[name="name"]').first();
  await name.waitFor({ timeout: 60_000 });
  await sleep(1500);
  await name.fill('b3-fresh two');
  log.length = 0;
  await page.locator('[data-test="button-submit"]').first().click();
  await sleep(3000);
  console.log('renamed:', list(log));
  console.log('  still the old name on the page:', await page.getByText('b3-fresh one').count(), 'new:', await page.getByText('b3-fresh two').count());
  await page.evaluate(() => window.next.router.push('/websites'));
  await sleep(4000);
  console.log('  list: old', await page.getByRole('row').filter({ hasText: 'b3-fresh one' }).count(), 'new', await page.getByRole('row').filter({ hasText: 'b3-fresh two' }).count());
} finally {
  await browser.close();
  await wipe();
}
