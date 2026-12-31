// node migration/attacks/b4/share-seq.mjs [rounds] : the exact order of share.mjs I, again and again
import { base, cleanup, ctxOpts, launch, setup, shows, soft } from './lib.mjs';
const d = (await setup())['b4-one']; const browser = await launch({ ignoreDefaultArgs: ['--disable-back-forward-cache'] });
try {
  for (let r = 0; r < Number(process.argv[2] ?? 6); r++) {
    const c = await browser.newContext(ctxOpts); const p = await c.newPage(); const errs = []; const loads = [];
    p.on('pageerror', e => errs.push(e.message.slice(0, 160)));
    p.on('load', () => loads.push(new URL(p.url()).pathname.slice(-4)));
    await p.goto(`${base}/share/${d.full}`); await shows(p, 3500);
    const out = [];
    for (const s of ['small', 'other', 'full', 'small', 'full', 'small', 'full']) {
      await soft(p, `/share/${d[s]}`); await shows(p, 3500);
      let ok = p.url().endsWith(d[s]);
      if (!ok) { await p.waitForTimeout(8000); ok = p.url().endsWith(d[s]) ? 'LATE' : 'LOST'; }
      out.push(`${s}:${ok}`);
    }
    console.log(r + 1, out.join(' '), 'full loads', loads.length, errs.join(' | '));
    await c.close();
  }
} finally { await browser.close(); await cleanup(); }
