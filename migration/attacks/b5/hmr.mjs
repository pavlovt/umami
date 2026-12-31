// B5b: edit and move files while `next dev` runs on BASE_URL, and watch what survives. Every source
// file it touches is put back in `restore()`, also on a failure. usage: node migration/attacks/b5/hmr.mjs
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3100';
const RUNE = 'src/store/app.rune.ts';
const MOVED = 'src/store/b5moved.rune.ts';
const COMPONENT = 'src/app/(main)/settings/preferences/TimeFormatSetting.tsx';

const originals = new Map();
function write(file, text) {
  const path = normalize(file);
  if (!originals.has(path)) originals.set(path, existsSync(path) ? readFileSync(path) : null);
  writeFileSync(path, text);
}
function remove(file) {
  const path = normalize(file);
  if (!originals.has(path)) originals.set(path, readFileSync(path));
  rmSync(path);
}
function edit(path, from, to) {
  const text = readFileSync(path, 'utf8');
  if (!text.includes(from)) throw new Error(`no "${from}" in ${path}`);
  write(path, text.replace(from, () => to));
}
function restore() {
  for (const [path, data] of originals) {
    if (data === null) rmSync(path, { force: true });
    else writeFileSync(path, data);
  }
  originals.clear();
}
process.on('SIGINT', () => (restore(), process.exit(1)));

const walk = dir =>
  readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const login = await fetch(`${BASE_URL}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'umami-local-admin' }),
});
const { token } = await login.json();

const browser = await chromium.launch();
const context = await browser.newContext();
await context.addInitScript(value => {
  localStorage.setItem('umami.auth', JSON.stringify(value));
}, token);
const page = await context.newPage();
const logs = [];
page.on('pageerror', e => logs.push(`pageerror: ${e.message}`));
page.on('console', m => {
  if (['error', 'warning'].includes(m.type()) || /Fast Refresh|HMR/.test(m.text()))
    logs.push(`${m.type()}: ${m.text().slice(0, 300)}`);
});

const select = page.locator('button').filter({ hasText: /^(Language default|12-hour|24-hour)/ });
const reset = select.locator('xpath=ancestor::div[2]').getByRole('button', { name: 'Reset' });
const counter = page.getByRole('button', { name: /^b5/ });
const wait = (ms = 5000) => page.waitForTimeout(ms);

async function report(step) {
  const mark = await page.evaluate(() => window.__b5mark ?? 'RELOADED').catch(e => e.message);
  const value = await select.innerText({ timeout: 3000 }).catch(() => '(no select)');
  const count = await counter.innerText({ timeout: 500 }).catch(() => '-');
  const overlay = await page
    .evaluate(() => {
      const root = document.querySelector('nextjs-portal')?.shadowRoot;
      const dialog = root?.querySelector('[role="dialog"]');
      return dialog ? dialog.textContent.replace(/\s+/g, ' ').slice(0, 400) : null;
    })
    .catch(() => null);
  console.log(`## ${step}\n  page=${mark} select=${value.trim()} counter=${count}`);
  if (overlay) console.log(`  overlay: ${overlay}`);
  for (const line of logs.splice(0)) console.log(`  ${line}`);
  await page.evaluate(() => (window.__b5mark ??= 'same')).catch(() => {});
}

// Memory says 24-hour; storage is then changed behind the app's back. A module that is evaluated
// again reads 12-hour from storage: the select tells whether the rune state survived.
async function arm() {
  await select.click();
  await page.getByRole('option', { name: '24-hour' }).click();
  await page.evaluate(() => {
    localStorage.setItem('umami.timeFormat', JSON.stringify('12h'));
    window.__b5mark = 'same';
  });
}

try {
  await page.goto(`${BASE_URL}/settings/preferences`, { timeout: 120000 });
  await select.waitFor({ timeout: 120000 });
  await wait(3000);
  console.log('storage key check', await page.evaluate(() => Object.keys(localStorage)));

  // A component with its own $state.
  edit(
    COMPONENT,
    'const timeFormat = app.timeFormat;',
    'const timeFormat = app.timeFormat;\n  let b5n = $state(0);',
  );
  edit(COMPONENT, '    <Row gap>\n', '    <Row gap>\n      <Button onPress={() => b5n++}>b5 {b5n}</Button>\n');
  edit(COMPONENT, "import { setItem }", "import { $state } from '@re-runes/react';\nimport { setItem }");
  await wait(8000);
  await arm();
  await counter.click();
  await counter.click();
  await report('0 armed, counter clicked twice');

  edit(COMPONENT, '>b5 {b5n}<', '>b5 edited {b5n}<');
  await wait();
  await report('1 component: markup edited');

  // Controls: a plain module the component imports, then the rune file it imports.
  await counter.click();
  await counter.click();
  const plain = 'src/lib/storage.ts';
  edit(plain, 'export function setItem', 'export const b5Plain = 1;\n\nexport function setItem');
  await wait();
  await report('1b control: plain module src/lib/storage.ts edited');
  await counter.click();
  await counter.click();

  edit(RUNE, 'export const app = {', 'export const b5Added = 1;\n\nexport const app = {');
  await wait();
  await report('2 rune file: export added');
  await reset.click();
  await wait(500);
  await report('2b Reset pressed after the edit (writer and reader in step?)');

  await counter.click();
  await counter.click();
  await arm();
  edit(RUNE, 'return settings.timeFormat;', "return settings.timeFormat || '';");
  await wait();
  await report('3 rune file: getter body edited');
  edit(RUNE, "return settings.timeFormat || '';", "return 'auto';");
  await wait();
  await report('3b getter now returns auto: is the new code live?');
  edit(RUNE, "return 'auto';", "return settings.timeFormat || '';");
  await wait();
  await report('3c getter restored');

  await arm();
  edit(RUNE, 'export const b5Added = 1;', 'export const b5Added = ;');
  await wait();
  await report('4 rune file: syntax error');
  edit(RUNE, 'export const b5Added = ;', 'export const b5Added = 2;');
  await wait(8000);
  await report('4b rune file: syntax fixed');

  await arm();
  edit(RUNE, 'export const b5Added = 2;', "export const b5Added = 2;\nthrow new Error('b5-eval');");
  await wait();
  await report('5 rune file: throws while it is evaluated');
  edit(RUNE, "\nthrow new Error('b5-eval');", '');
  await wait(8000);
  await report('5b rune file: throw removed');

  // Move the file first and fix the importers after, as an editor does.
  if (!(await select.isVisible())) await page.reload();
  await select.waitFor({ timeout: 60000 });
  await wait(3000);
  await arm();
  write(MOVED, readFileSync(RUNE));
  remove(RUNE);
  await wait(6000);
  await report('6 rune file moved, importers not yet changed');
  for (const file of walk('src')) {
    if (!/\.tsx?$/.test(file) || /\.test\./.test(file) || file.endsWith('b5moved.rune.ts')) continue;
    const text = readFileSync(file, 'utf8');
    if (/(@\/store|\.)\/app\.rune'/.test(text))
      write(file, text.replace(/(@\/store|\.)\/app\.rune'/g, "$1/b5moved.rune'"));
  }
  await wait(12000);
  await report('6b importers point at the new path');
  await arm();
  await reset.click();
  await wait(500);
  await report('6c Reset after the move');

  restore();
  await wait(12000);
  await report('7 everything put back');
} catch (error) {
  console.log('FAILED', error.message);
  await report('at failure');
} finally {
  restore();
  await browser.close();
}
