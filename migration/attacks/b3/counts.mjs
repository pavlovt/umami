// How often the same request is sent, on a secure page and on one without `crypto.subtle`.
import { open, repeated, saas, sleep } from './lib.mjs';
for (const insecure of [false, true]) {
  const { browser, page, log } = await open({ insecure });
  for (const path of ['/websites', `/websites/${saas.id}`, `/websites/${saas.id}/realtime`]) {
    log.length = 0;
    await page.goto(path, { timeout: 120_000 });
    await sleep(8000);
    console.log(insecure ? 'INSECURE' : 'secure', path.replace(saas.id, ':id'), 'requests', log.length);
    for (const line of repeated(log)) console.log('   ', line.replaceAll(saas.id, ':id'));
  }
  // The way back within the app, inside the 60 s of `staleTime`.
  await page.goto('/websites');
  await page.getByRole('link', { name: saas.name }).first().click();
  await sleep(7000);
  log.length = 0;
  await page.locator('a[href="/websites"]').first().click();
  await sleep(3000);
  await page.getByRole('link', { name: saas.name }).first().click();
  await sleep(6000);
  console.log(insecure ? 'INSECURE' : 'secure', 'back and forth while fresh: requests', log.length);
  await browser.close();
}
