// node migration/attacks/b4/share.mjs : share links, signed in / signed out / one share after another
import { base, cleanup, ctxOpts, launch, login, nameToken, one, record, setup, shows, signIn, soft, two } from './lib.mjs';
const say = (t, v) => console.log(t.padEnd(46), typeof v === 'string' ? v : JSON.stringify(v));
const data = await setup(); const d1 = data['b4-one']; const d2 = data['b4-two'];
const ids = [[d1.site, 'SITE1'], [d1.site2, 'SITE1other'], [d2.site, 'SITE2'], [d1.id, 'ONE'], [d2.id, 'TWO'], [d1.full, 'full'], [d1.small, 'small'], [d1.other, 'other'], [d2.full, 'two-full']];
const clean = s => ids.reduce((a, [id, n]) => a.replaceAll(id, n), s).replace(/startAt=.*?(?= as=)/, '...');
const browser = await launch({ ignoreDefaultArgs: ['--disable-back-forward-cache'] });
const pick = process.argv[2];
const run = async (name, fn) => {
  if (pick && !pick.includes(name[0])) return;
  console.log(`\n### ${name}`);
  const c = await browser.newContext(ctxOpts); c.setDefaultTimeout(60000);
  try { await fn(c); } catch (e) { console.log('FAILED', e.message.slice(0, 400)); }
  await c.close();
};
const menu = async p => { const s = await shows(p, 3500); s.url = clean(s.url); s.menu = await p.locator('a[href*="/share/"]').evaluateAll(a => a.map(x => x.getAttribute('href').split('/').slice(3).join('/') || 'root')); return s; };
const flush = log => { for (const l of log.take()) console.log('   ', clean(l).slice(0, 150)); };
try {
  await run('H share of one visited by two (signed in), back to the app, signed out', async c => {
    const p = await c.newPage(); const log = record(p); await signIn(p, two); await shows(p); log.take();
    await p.goto(`${base}/share/${d1.small}`); say('two on share small', await menu(p)); flush(log);
    await soft(p, '/websites'); say('soft to /websites', await menu(p)); flush(log);
    await soft(p, `/websites/${d1.site}`); say('soft to the app page of SITE1', await menu(p)); flush(log);
    await soft(p, `/share/${d1.small}`); say('soft back to the share', await menu(p)); flush(log);
    await p.evaluate(() => localStorage.removeItem('umami.auth'));
    await soft(p, `/share/${d1.small}/events`); say('token gone, /events of the share', await menu(p)); flush(log);
    await p.reload(); say('reload, signed out', await menu(p)); flush(log);
    await soft(p, `/websites/${d1.site}`); await p.waitForTimeout(3000); say('signed out, soft to the app', await menu(p)); flush(log);
  });
  await run('I one share after another, soft', async c => {
    const p = await c.newPage(); const log = record(p);
    await p.goto(`${base}/share/${d1.full}`); say('full', await menu(p)); flush(log);
    for (const s of ['small', 'other', 'full', 'small', 'full']) { await soft(p, `/share/${d1[s]}`); say(s, await menu(p)); flush(log); }
    await soft(p, `/share/${d2.full}`); say('two-full', await menu(p)); flush(log);
    await p.goBack(); say('back', await menu(p)); flush(log);
    for (const s of ['small', 'other', 'full']) await soft(p, `/share/${d1[s]}`);
    say('three at once, ends at full', await menu(p)); flush(log);
  });
  await run('K owner: app page, then the share of the same site, then app', async c => {
    const p = await c.newPage(); const log = record(p); await signIn(p, one);
    await soft(p, `/websites/${d1.site}`); say('app page', await menu(p)); log.take();
    await soft(p, `/share/${d1.small}`); say('share', await menu(p)); flush(log);
    await soft(p, `/websites/${d1.site}`); say('app page again', await menu(p)); flush(log);
  });
  await run('B back/forward cache after a sign-out', async c => {
    const p = await c.newPage(); const log = record(p);
    await p.addInitScript(() => addEventListener('pageshow', e => { window.__persisted = e.persisted; }));
    await signIn(p, one); await soft(p, '/boards'); await shows(p); await soft(p, '/logout'); await p.waitForURL('**/login'); await signIn(p, two); await shows(p); log.take();
    for (let i = 0; i < 5; i++) { await p.goBack().catch(() => {}); say(`back ${i + 1}`, { ...(await menu(p)), persisted: await p.evaluate(() => window.__persisted) }); flush(log); }
  });
} finally { await browser.close(); await cleanup(); }
