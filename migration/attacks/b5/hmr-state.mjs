// B5b: does a component's own state live through a Fast Refresh? A `$state` counter and a `useState`
// counter (the control) sit in the same component; each step edits one file and reads both.
// usage: node migration/attacks/b5/hmr-state.mjs   (dev server on BASE_URL; sources are put back)
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3100';
const COMPONENT = 'src/app/(main)/settings/preferences/TimeFormatSetting.tsx';
const RUNE = 'src/store/app.rune.ts';
const PLAIN = 'src/lib/storage.ts';

const originals = new Map([COMPONENT, RUNE, PLAIN].map(path => [path, readFileSync(path, 'utf8')]));
const restore = () => originals.forEach((text, path) => writeFileSync(path, text));
function edit(path, from, to) {
  const text = readFileSync(path, 'utf8');
  if (!text.includes(from)) throw new Error(`no "${from}" in ${path}`);
  writeFileSync(path, text.replace(from, () => to));
}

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
const rune = page.getByRole('button', { name: /^rune/ });
const hook = page.getByRole('button', { name: /^hook/ });

async function click() {
  for (const button of [rune, rune, hook, hook]) await button.click();
}
async function step(name, change) {
  await click();
  const before = [await rune.innerText(), await hook.innerText()];
  change();
  await page.waitForTimeout(5000);
  const after = [await rune.innerText(), await hook.innerText()];
  console.log(`${name}: ${before.join(', ')} -> ${after.join(', ')}`);
}

try {
  await page.goto(`${BASE_URL}/settings/preferences`, { timeout: 120000 });
  edit(COMPONENT, "import { setItem }", "import { $state } from '@re-runes/react';\nimport { useState } from 'react';\nimport { setItem }");
  edit(COMPONENT, 'const timeFormat = app.timeFormat;', 'const timeFormat = app.timeFormat;\n  let n = $state(0);\n  const [h, setH] = useState(0);');
  edit(COMPONENT, '    <Row gap>\n', '    <Row gap>\n      <Button onPress={() => n++}>rune {n}</Button>\n      <Button onPress={() => setH(h + 1)}>hook {h}</Button>\n');
  await rune.waitFor({ timeout: 60000 });
  await page.waitForTimeout(3000);

  await step('component markup', () => edit(COMPONENT, '>rune {n}<', '>rune: {n}<'));
  await step('rune file, comment only', () => edit(RUNE, 'export const app = {', '// b5\nexport const app = {'));
  await step('rune file, getter body', () => edit(RUNE, 'return settings.timeFormat;', "return settings.timeFormat || '';"));
  await step('plain module storage.ts', () => edit(PLAIN, 'export function setItem', 'export const b5 = 1;\n\nexport function setItem'));
} finally {
  restore();
  await browser.close();
}
