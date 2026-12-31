// node migration/attacks/b4/switch.mjs : sign out / switch / token removed / two tabs
import { api, base, cleanup, ctxOpts, launch, login, nameToken, one, record, setup, shows, signIn, soft, two } from './lib.mjs';
const say = (t, v) => console.log(t.padEnd(52), typeof v === 'string' ? v : JSON.stringify(v));
const data = await setup();
const browser = await launch();
const pick = process.argv[2];
const run = async (name, fn) => {
  if (pick && !name.startsWith(pick)) return;
  console.log(`\n### ${name}`);
  const context = await browser.newContext(ctxOpts);
  context.setDefaultTimeout(60000);
  try { await fn(context); } catch (e) { console.log('FAILED', e.message.slice(0, 500)); }
  await context.close();
};
const nav = async (page, path) => { await page.locator(`a[href="${path}"]`).first().click(); await page.waitForURL(`**${path}`); };
try {
  await run('A menu sign-out, sign in as two', async c => {
    const p = await c.newPage(); const log = record(p);
    await signIn(p, one); say('one', await shows(p));
    for (const x of ['/boards', '/links']) { await nav(p, x); say(x, await shows(p)); }
    await soft(p, '/logout'); await p.waitForURL('**/login'); say('after /logout', await shows(p)); log.take();
    await signIn(p, two); say('two', await shows(p));
    for (const x of ['/boards', '/links', '/teams']) { await soft(p, x); say(x, await shows(p)); }
    console.log(log.take().join('\n'));
  });
  await run('C two tabs, the second switches user', async c => {
    const p = await c.newPage(); const log = record(p, 'tab1 ');
    await signIn(p, one); await nav(p, '/boards'); await nav(p, '/websites'); say('tab1 one', await shows(p));
    const q = await c.newPage();
    await q.goto(`${base}/logout`); await q.waitForURL('**/login'); await signIn(q, two); say('tab2 two', await shows(q)); log.take();
    for (const x of ['/boards', '/links', '/websites', '/teams']) { await soft(p, x); say(`tab1 ${x}`, await shows(p)); }
    say('tab1 wait 62 s', ''); await p.waitForTimeout(62000);
    for (const x of ['/boards', '/websites']) { await soft(p, x); say(`tab1 ${x} after 60 s`, await shows(p)); }
    await soft(p, `/websites/${data['b4-one'].site}`); say('tab1 site of one', await shows(p, 5000));
    console.log(log.take().join('\n'));
  });
  await run('D token removed mid-session', async c => {
    const p = await c.newPage(); const log = record(p);
    await signIn(p, one); await shows(p); log.take();
    await p.evaluate(() => localStorage.removeItem('umami.auth'));
    for (const x of ['/boards', '/websites', '/links']) { await soft(p, x); say(x, await shows(p)); }
    let n = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) n++; });
    await soft(p, '/'); await p.waitForTimeout(6000);
    say('navigations in 6 s after going to /', String(n)); say('ends at', await shows(p, 500));
    console.log(log.take().slice(0, 25).join('\n'));
  });
  await run('E signed out in tab 2, tab 1 opens a team', async c => {
    const p = await c.newPage(); const log = record(p, 'tab1 ');
    await signIn(p, one); await shows(p);
    const q = await c.newPage(); await q.goto(`${base}/logout`); await q.waitForURL('**/login'); log.take();
    let n = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) n++; });
    await soft(p, `/teams/${data['b4-one'].team}/websites`); await p.waitForTimeout(8000);
    say('navigations in 8 s', String(n)); say('ends at', await shows(p, 500));
    console.log(log.take().slice(0, 20).join('\n'));
  });
  await run('F switch without a reload (user cleared, module cache kept)', async c => {
    const p = await c.newPage(); const log = record(p);
    await signIn(p, one); await shows(p); await soft(p, '/boards'); await shows(p); log.take();
    const t = await login(two); nameToken(t, 'b4-two');
    await soft(p, `/sso?token=${encodeURIComponent(t)}&url=/websites`); say('after /sso as two', await shows(p, 4000));
    await soft(p, '/boards'); say('/boards', await shows(p));
    console.log(log.take().join('\n'));
  });
  await run('G password change renews the token', async c => {
    const p = await c.newPage(); const log = record(p, 'tab1 ');
    await signIn(p, one); const q = await c.newPage(); const log2 = record(q, 'tab2 ');
    await q.goto(`${base}/websites`); await shows(q); await shows(p); log.take(); log2.take();
    const old = data['b4-one'].token; nameToken(old, 'one-old');
    await p.goto(`${base}/settings/security`); await shows(p);
    await p.getByRole('button', { name: /password/i }).first().click();
    const f = p.getByRole('dialog').locator('input[type=password]');
    await f.nth(0).fill(one.password); await f.nth(1).fill('umami-local-second'); await f.nth(2).fill('umami-local-second');
    await p.getByRole('dialog').getByRole('button', { name: 'Save' }).click(); await p.waitForTimeout(2500);
    const now = await p.evaluate(() => JSON.parse(localStorage.getItem('umami.auth'))); nameToken(now, 'one-new');
    say('token replaced', String(now !== old)); log.take();
    await soft(p, '/links'); say('tab1 /links', await shows(p)); await soft(q, '/links'); say('tab2 /links', await shows(q));
    console.log([...log.take(), ...log2.take()].join('\n'));
    const n = await login({ username: one.username, password: 'umami-local-second' });
    await api('/me/password', n, { currentPassword: 'umami-local-second', newPassword: one.password });
  });
} finally { await browser.close(); await cleanup(); }
