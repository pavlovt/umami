// The pages of the app send no text from the server, so nothing there can mismatch. This adds a page
// to a clone that does show the stores in the server's HTML, and loads it with stored settings.
// Usage: node migration/attacks/b2/first-paint.mjs <clone> <port|master> [port]
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [folder, kind, port = '3115'] = process.argv.slice(2);
const clone = path.resolve(folder ?? '');
if (!folder || clone === process.cwd()) throw new Error('give the folder of a clone');
const dir = path.join(clone, 'src/app/b2');
mkdirSync(dir, { recursive: true });

const read =
  kind === 'master'
    ? `import { useApp } from '@/store/app';
import { useDashboard } from '@/store/dashboard';
const useShown = () => ({ locale: useApp(s => s.locale), limit: useDashboard(s => s.limit) });`
    : `import { app } from '@/store/app.rune';
import { dashboard } from '@/store/dashboard.rune';`;
writeFileSync(
  path.join(dir, 'Shown.tsx'),
  `'use client';
${read}
export function Settings() {
  ${kind === 'master' ? 'const { locale, limit } = useShown();' : 'const locale = app.locale; const limit = dashboard.current.limit;'}
  return <><p id="locale" title={locale}>{locale}</p><p id="limit" title={String(limit)}>{limit}</p></>;
}
`,
);
writeFileSync(path.join(dir, 'page.tsx'), `import { Settings } from './Shown';\nexport default function Page() { return <Settings />; }\n`);

let log = '';
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--turbo', '-p', port], { cwd: clone, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
server.stdout.on('data', d => (log += d));
server.stderr.on('data', d => (log += d));
const browser = await chromium.launch();
try {
  for (let i = 0; i < 60 && !log.includes('Ready'); i++) await new Promise(r => setTimeout(r, 500));
  if (!log.includes('Ready')) console.log(log.slice(-400));
  const url = `http://localhost:${port}/b2`;
  const html = await (await fetch(url)).text();
  console.log(kind, 'server:', html.match(/<p id="locale".*?<\/p>/)?.[0], html.match(/<p id="limit".*?<\/p>/)?.[0]);
  for (const stored of [{ 'umami.locale': 'de-DE' }, { 'umami.dashboard': { limit: 3 } }]) {
    const page = await browser.newPage();
    const said = [];
    page.on('console', m => /hydrat|didn't match|re-runes/i.test(m.text()) && said.push(m.text().replace(/\s+/g, ' ').slice(0, 130)));
    page.on('pageerror', e => said.push(`PAGEERROR ${e.message.replace(/\s+/g, ' ').slice(0, 130)}`));
    await page.addInitScript(s => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), stored);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const shown = await page.evaluate(() => ['locale', 'limit'].map(id => { const e = document.getElementById(id); return `${id}: text ${e?.textContent}, title ${e?.title}`; }).join('; '));
    console.log(' stored', JSON.stringify(stored), '->', shown, '|', said.length ? said.slice(0, 2).join(' || ') : 'no message');
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
