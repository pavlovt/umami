// B5a: heap over many navigations (as migration/measure.mjs), sampled every 100, to tell a leak from
// warm-up. Needs a production build on BASE_URL. usage: node migration/attacks/b5/heap.mjs [total]
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3101';
const TOTAL = Number(process.argv[2] || 1200);

const json = async (path, options = {}) => {
  const response = await fetch(`${BASE_URL}/api${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...options.headers },
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
};
const { token } = await json('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ username: 'admin', password: 'umami-local-admin' }),
});
const { data } = await json('/websites', { headers: { authorization: `Bearer ${token}` } });
const overview = `/websites/${data.find(w => w.name === 'Demo SaaS').id}`;

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(value => {
  localStorage.setItem('umami.auth', JSON.stringify(value));
}, token);
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`${BASE_URL}${overview}`);
await page.getByText('Visitors', { exact: true }).first().waitFor();

const cdp = await context.newCDPSession(page);
async function sample(n) {
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const counters = await cdp.send('Memory.getDOMCounters');
  console.log(
    JSON.stringify({
      navigations: n,
      heapKb: Math.round(usedSize / 1024),
      documents: counters.documents,
      nodes: counters.nodes,
      listeners: counters.jsEventListeners,
    }),
  );
}

const routes = [`${overview}/events`, `${overview}/sessions`, `${overview}/realtime`, overview];
async function go(path) {
  await page.locator(`a[href="${path}"]`).first().click();
  await page.waitForURL(url => url.pathname === path);
  await page.waitForLoadState('networkidle');
}

for (const path of routes) await go(path);
await sample(0);
for (let i = 0; i < TOTAL; i++) {
  await go(routes[i % routes.length]);
  if ((i + 1) % 100 === 0) await sample(i + 1);
}
console.log('pageerrors', errors.length, errors.slice(0, 3));
await browser.close();
