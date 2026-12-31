// node migration/attacks/b4/share-lost.mjs [gap ms] : does router.push between two shares ever get lost?
import { base, cleanup, ctxOpts, launch, setup, soft } from './lib.mjs';
const gap = Number(process.argv[2] ?? 3500);
const d = (await setup())['b4-one'];
const browser = await launch();
try {
  for (const [name, a, b] of [['same site, two shares', `/share/${d.full}`, `/share/${d.small}`], ['two sites', `/share/${d.full}`, `/share/${d.other}`], ['control: /login and a share', '/login', `/share/${d.small}`]]) {
    const c = await browser.newContext(ctxOpts); const p = await c.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
    p.on('console', m => { if (m.type() === 'error' && !/401|WebSocket/.test(m.text())) errs.push(m.text().slice(0, 200)); });
    p.on('request', r => { if (r.headers().rsc) reqs.push(r.url().replace(base, '').slice(0, 60)); });
    var reqs = [];
    await p.goto(base + a); await p.waitForTimeout(gap);
    const out = [];
    for (let i = 0; i < 12; i++) {
      const to = i % 2 ? a : b; reqs = []; const t = Date.now();
      await soft(p, to);
      const ok = await p.waitForURL(u => u.pathname === to, { timeout: 15000 }).then(() => true, () => false);
      out.push(ok ? `${Date.now() - t}ms` : `LOST(rsc ${reqs.length})`);
      await p.waitForTimeout(gap);
    }
    console.log(name.padEnd(30), out.join(' ')); console.log('   errors:', [...new Set(errs)].slice(0, 4));
    await c.close();
  }
} finally { await browser.close(); await cleanup(); }
