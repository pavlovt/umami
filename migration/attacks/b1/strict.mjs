// Opens the ported pages once and lists what was asked for more than once, what failed and what the
// console says. Compare: a server with reactStrictMode on, one with it off, and master.
// node migration/attacks/b1/strict.mjs   (BASE_URL=... for another server)
import { open, repeated, saas, sleep } from './lib.mjs';

const { browser, page, log, errors } = await open();
page.on('response', r => r.status() >= 400 && r.url().includes('/api/') && errors.push(`${r.status()} ${r.url().slice(0, 120)}`));
const site = `/websites/${saas.id}`;
const wait = Number(process.env.SETTLE ?? 5000);
const only = process.argv[2]; // such as /revenue
for (const path of only ? [site + only] : [site, `${site}/events`, `${site}/sessions`, `${site}/realtime`, `${site}/goals`, `${site}/funnels`,
  `${site}/journeys`, `${site}/revenue`, `${site}/settings`, '/websites', '/boards', '/links', '/settings/preferences', '/settings/teams']) {
  await page.goto(path); await sleep(wait); // the first time the dev server compiles
  log.length = 0; errors.length = 0;
  await page.reload(); await sleep(wait);
  console.log(path.replace(site, '<site>'), 'requests', log.length, 'aborted', log.filter(l => l.failed).length,
    'loading', await page.locator('[role=progressbar], [aria-busy=true]').count(), 'text', (await page.locator('main, body').first().innerText()).length);
  for (const line of repeated(log)) console.log('   ', line.replace(saas.id, '<id>'));
  for (const e of new Set(errors.filter(e => !e.includes('Failed to load resource')))) console.log('    !', e.slice(0, 200));
}
await browser.close();
