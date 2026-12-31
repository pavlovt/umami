// X18: bundle size, time to the first screen and heap after 200 navigations.
// Needs a production build served on BASE_URL and a seeded database:
//   node node_modules/next/dist/bin/next build --turbo
//   node node_modules/next/dist/bin/next start -p 3100
//   node migration/measure.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3100';
const NAVIGATIONS = 200;
const RUNS = 5;

function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

const chunks = files('.next/static').filter(path => path.endsWith('.js'));
let raw = 0;
let gzip = 0;
for (const path of chunks) {
  const source = readFileSync(path);
  raw += source.length;
  gzip += gzipSync(source).length;
}

async function api(path, options = {}) {
  const response = await fetch(`${BASE_URL}/api${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...options.headers },
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

const { token } = await api('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ username: 'admin', password: 'umami-local-admin' }),
});
const { data } = await api('/websites', { headers: { authorization: `Bearer ${token}` } });
const site = data.find(website => website.name === 'Demo SaaS');
const overview = `/websites/${site.id}`;

const browser = await chromium.launch();

async function open() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(value => {
    localStorage.setItem('umami.auth', JSON.stringify(value));
  }, token);
  const page = await context.newPage();
  const started = Date.now();
  await page.goto(`${BASE_URL}${overview}`);
  // The first screen is there when the metric cards are filled.
  await page.getByText('Visitors', { exact: true }).first().waitFor();
  await page.locator('[title]').filter({ hasText: /\d/ }).first().waitFor();
  return { context, page, time: Date.now() - started };
}

const times = [];
let scripts;
for (let run = 0; run < RUNS; run++) {
  const { context, page, time } = await open();
  times.push(time);
  await page.waitForLoadState('networkidle');
  scripts = await page.evaluate(() => {
    const entries = performance.getEntriesByType('resource').filter(e => e.name.endsWith('.js'));
    return {
      count: entries.length,
      decoded: entries.reduce((sum, e) => sum + e.decodedBodySize, 0),
      encoded: entries.reduce((sum, e) => sum + e.encodedBodySize, 0),
    };
  });
  await context.close();
}
times.sort((a, b) => a - b);

const { context, page } = await open();
const cdp = await context.newCDPSession(page);
async function heap() {
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  return (await cdp.send('Runtime.getHeapUsage')).usedSize;
}

const routes = [`${overview}/events`, `${overview}/sessions`, `${overview}/realtime`, overview];
async function go(path) {
  await page.locator(`a[href="${path}"]`).first().click();
  await page.waitForURL(url => url.pathname === path);
  await page.waitForLoadState('networkidle');
}

// One warm-up round, so every route's code is loaded before the first reading.
for (const path of routes) await go(path);
const heapStart = await heap();
for (let i = 0; i < NAVIGATIONS; i++) await go(routes[i % routes.length]);
const heapEnd = await heap();

await browser.close();

const kb = bytes => Math.round(bytes / 1024);
console.log(
  JSON.stringify(
    {
      staticJs: { files: chunks.length, kb: kb(raw), gzipKb: kb(gzip) },
      overviewJs: { files: scripts.count, kb: kb(scripts.decoded), gzipKb: kb(scripts.encoded) },
      firstScreenMs: { median: times[Math.floor(RUNS / 2)], min: times[0], max: times.at(-1) },
      heapKb: { start: kb(heapStart), end: kb(heapEnd), navigations: NAVIGATIONS },
    },
    null,
    2,
  ),
);
