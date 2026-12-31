// Shared by the B1 (render) attack scripts. Run one with: node migration/attacks/b1/<name>.mjs
import { chromium } from '@playwright/test';

export const base = process.env.BASE_URL ?? 'http://localhost:3100';
export const admin = { username: 'admin', password: 'umami-local-admin' };

export async function call(path, token, data, method = data ? 'POST' : 'GET') {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: data && JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export const token = (await call('/auth/login', null, admin)).token;
export const sites = (await call('/websites?pageSize=100', token)).data;
export const saas = sites.find(w => w.name.includes('SaaS'));
export const blog = sites.find(w => w.id !== saas.id && w.name.startsWith('Demo'));

/** A signed-in page whose API requests are written to `log`. */
export async function open({ insecure = false } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: base,
    locale: 'en-US',
    timezoneId: 'Europe/Sofia',
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(t => localStorage.setItem('umami.auth', JSON.stringify(t)), token);
  // What a page has at http://<any host but localhost>.
  if (insecure) {
    await context.addInitScript(() =>
      Object.defineProperty(Crypto.prototype, 'subtle', { get: () => undefined }),
    );
  }
  const page = await context.newPage();
  page.setDefaultTimeout(Number(process.env.WAIT ?? 30_000));
  page.setDefaultNavigationTimeout(Number(process.env.WAIT ?? 30_000));
  const log = [];
  const start = Date.now();
  page.on('request', r => {
    if (r.url().includes('/api/')) {
      log.push({ at: Date.now() - start, method: r.method(), url: r.url().replace(/^.*?\/api/, ''), r });
    }
  });
  page.on('requestfailed', r => {
    const one = log.find(l => l.r === r);
    if (one) one.failed = r.failure()?.errorText;
  });
  page.on('response', r => {
    const one = log.find(l => l.r === r.request());
    if (one) one.status = r.status();
  });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message.slice(0, 300)));
  page.on('console', m => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ' ' + m.text().slice(0, 300));
  });
  return { browser, context, page, log, errors };
}

/** url -> how many times it was asked for. */
export function counts(log, path = false) {
  const all = {};
  for (const { method, url } of log) {
    const key = `${method} ${path ? url.split('?')[0] : url}`;
    all[key] = (all[key] ?? 0) + 1;
  }
  return all;
}

export const repeated = log =>
  Object.entries(counts(log)).filter(([, n]) => n > 1).map(([k, n]) => `${n}x ${k.slice(0, 170)}`);
