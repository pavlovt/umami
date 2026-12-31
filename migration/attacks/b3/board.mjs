// A board with ten of the same component: how many requests, at first and at each tick of the interval?
import { call, open, repeated, saas, sleep, token } from './lib.mjs';
const kinds = process.argv.slice(2).length ? process.argv.slice(2) : ['WebsiteMetricsBar', 'RealtimeActiveUsers', 'RealtimeChart'];
for (const type of kinds) {
  const rows = Array.from({ length: 5 }, (_, i) => ({
    id: `r${i}`,
    columns: [0, 1].map(n => ({ id: `c${i}${n}`, component: { type, entityType: 'website', entityId: saas.id, websiteId: saas.id } })),
  }));
  const board = await call('/boards', token, { type: 'mixed', name: 'b3-ten', parameters: { rows } });
  const { browser, page, log } = await open();
  try {
    await page.goto(`/boards/${board.id}`, { timeout: 120_000 });
    await sleep(8000);
    console.log(type, 'after 8 s:', log.length, 'requests; more than once:', repeated(log).map(s => s.replaceAll(saas.id, ':id')).join(', ') || 'none');
    log.length = 0;
    await sleep(21000);
    const all = log.map(l => `${l.at} ${l.url.replaceAll(saas.id, ':id').slice(0, 45)} ${l.failed ? 'aborted' : l.status ?? 'open'}`);
    console.log('  next 21 s:', all.length, 'requests, aborted', log.filter(l => l.failed).length);
    for (const l of all.slice(0, 14)) console.log('    ', l);
  } finally {
    await browser.close();
    await call(`/boards/${board.id}`, token, undefined, 'DELETE');
  }
}
