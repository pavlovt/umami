// B5c: do production errors map back to the source? Needs a build made with
// `productionBrowserSourceMaps: true` and these two temporary lines, served on BASE_URL:
//   src/store/app.rune.ts, first line of setTimeFormat:
//     if ((globalThis as any).__b5 === 'store') throw new Error('b5-store');
//   TimeFormatSetting.tsx, after `const timeFormat = app.timeFormat;`:
//     if ((globalThis as any).__b5 === 'render') throw new Error('b5-render');
import { readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3101';
const login = await fetch(`${BASE_URL}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'umami-local-admin' }),
});
const { token } = await login.json();
const browser = await chromium.launch();

function map(url, line, column) {
  const file = `.next/static/${decodeURIComponent(new URL(url).pathname.split('/_next/static/')[1])}`;
  const reference = readFileSync(file, 'utf8').match(/sourceMappingURL=(\S+)/)?.[1];
  if (!reference) return `no source map for ${file}`;
  const payload = JSON.parse(
    readFileSync(new URL(reference, `file:///${process.cwd().replaceAll('\\', '/')}/${file}`), 'utf8'),
  );
  const entry = new SourceMap(payload).findEntry(line - 1, column - 1);
  if (!entry.originalSource) return 'unmapped';
  const sections = payload.sections?.map(s => s.map) ?? [payload];
  const owner = sections.find(s => s.sources.includes(entry.originalSource));
  const content = owner?.sourcesContent?.[owner.sources.indexOf(entry.originalSource)];
  const text = content?.split('\n')[entry.originalLine] ?? '';
  return `${entry.originalSource.replace(/.*\/src\//, 'src/')}:${entry.originalLine + 1}:${entry.originalColumn + 1}  | ${text.trim().slice(0, 130)}`;
}

for (const mode of ['store', 'render']) {
  const context = await browser.newContext();
  await context.addInitScript(v => localStorage.setItem('umami.auth', JSON.stringify(v)), token);
  if (mode === 'render') await context.addInitScript(() => (globalThis.__b5 = 'render'));
  const page = await context.newPage();
  const stacks = new Set();
  page.on('pageerror', e => stacks.add(e.stack));
  page.on('console', async m => {
    if (m.type() !== 'error') return;
    for (const arg of m.args()) {
      const stack = await arg.evaluate(a => a?.stack).catch(() => null);
      if (stack) stacks.add(stack);
    }
  });
  await page.goto(`${BASE_URL}/settings/preferences`);
  if (mode === 'store') {
    const select = page.locator('button').filter({ hasText: /^(Language default|12-hour|24-hour)/ });
    await select.waitFor();
    await page.evaluate(() => (globalThis.__b5 = 'store'));
    await select.locator('xpath=ancestor::div[2]').getByRole('button', { name: 'Reset' }).click();
  }
  await page.waitForTimeout(4000);
  console.log(`## ${mode}: ${stacks.size} stack(s)`);
  for (const stack of [...stacks].filter(s => s.includes('b5-')).slice(0, 1)) {
    console.log(stack.split('\n')[0]);
    for (const frame of stack.split('\n').slice(1, 6)) {
      const m = frame.match(/(https?:\/\/[^\s)]+):(\d+):(\d+)/);
      if (m) console.log(`  ${frame.trim().split(' (')[0].slice(0, 60)} => ${map(m[1], +m[2], +m[3])}`);
    }
  }
  if (mode === 'render') {
    const body = await page.locator('body').innerText();
    console.log('  screen:', body.replace(/\s+/g, ' ').slice(0, 200));
  }
  await context.close();
}
await browser.close();
