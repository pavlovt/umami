// Reports are POSTs that read: how often are they sent, with and without `crypto.subtle`?
import { open, repeated, saas, sleep } from './lib.mjs';
for (const insecure of [false, true]) {
  const { browser, page, log } = await open({ insecure });
  await page.goto(`/websites/${saas.id}/retention`);
  await sleep(6000);
  const link = name => page.locator(`a[href$="/${saas.id}/${name}"]`).first();
  console.log(insecure ? 'INSECURE' : 'secure', 'subtle:', await page.evaluate(() => typeof crypto.subtle), page.url().split('/').pop(),
    'POSTs on open:', log.filter(l => l.method === 'POST').map(l => l.url.replaceAll(saas.id, ':id')).join(', '));
  log.length = 0;
  await link('goals').click(); await sleep(5000);
  console.log('   goals:', page.url().split('/').pop(), log.length);
  log.length = 0;
  await link('retention').click(); await sleep(5000);
  console.log('   back on retention:', page.url().split('/').pop(), log.map(l => `${l.method} ${l.url.replaceAll(saas.id, ':id')}`).join(', ') || 'nothing sent');
  await browser.close();
}
