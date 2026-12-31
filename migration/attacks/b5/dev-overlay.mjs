// B5c, dev server: which line does the error overlay give for a throw in a component? A temporary
// throw is put on line 10 of TimeFormatSetting.tsx and taken out again.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3100';
const FILE = 'src/app/(main)/settings/preferences/TimeFormatSetting.tsx';
const PLAIN = 'src/app/(main)/settings/preferences/B5Plain.tsx';
const original = readFileSync(FILE, 'utf8');
const login = await fetch(`${BASE_URL}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'umami-local-admin' }),
});
const { token } = await login.json();
const browser = await chromium.launch();
const context = await browser.newContext();
await context.addInitScript(v => localStorage.setItem('umami.auth', JSON.stringify(v)), token);
const page = await context.newPage();
try {
  const marker = 'const timeFormat = app.timeFormat;';
  // `node dev-overlay.mjs plain`: the control, the throw is in a new file that has no runes.
  if (process.argv[2] === 'plain') {
    writeFileSync(
      PLAIN,
      "export function B5Plain({ on }: { on: string }) {\n  if (on) throw new Error('b5-dev');\n  return null;\n}\n",
    );
    writeFileSync(
      FILE,
      "import { B5Plain } from './B5Plain';\n" +
        original.replace('    <Row gap>\n', '    <Row gap>\n      <B5Plain on={timeFormat} />\n'),
    );
  } else {
    writeFileSync(FILE, original.replace(marker, `${marker}\n  if (timeFormat) throw new Error('b5-dev');`));
  }
  await page.goto(`${BASE_URL}/settings/preferences`, { timeout: 90000 });
  await page.waitForTimeout(8000);
  const text = await page.evaluate(() => {
    const root = document.querySelector('nextjs-portal')?.shadowRoot;
    return root?.querySelector('[role="dialog"]')?.textContent ?? 'no overlay';
  });
  console.log(text.replace(/\s+/g, ' ').slice(0, 700));
} finally {
  writeFileSync(FILE, original);
  rmSync(PLAIN, { force: true });
  await browser.close();
}
