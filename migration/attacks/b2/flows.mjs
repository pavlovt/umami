// Sign in, move about, write, log out: where each step lands and which requests left the base path.
// Usage: BASE_URL=http://localhost:3111/umami node migration/attacks/b2/flows.mjs
import { chromium } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://localhost:3100';
const prefix = new URL(base).pathname.replace(/\/$/, '');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
const outside = new Set();
const failed = new Set();
const hosts = new Map();
page.on('request', r => {
  const u = new URL(r.url());
  if (u.hostname === 'localhost' && u.origin === new URL(base).origin && !u.pathname.startsWith(`${prefix}/`)) outside.add(`${r.method()} ${u.pathname}`);
  if (u.pathname.includes('/api/')) hosts.set(`${u.origin}${u.pathname.split('/api/')[0]} ${u.pathname.includes('/api/auth/') ? 'auth' : 'rest'}`, (hosts.get(`${u.origin}${u.pathname.split('/api/')[0]} ${u.pathname.includes('/api/auth/') ? 'auth' : 'rest'}`) ?? 0) + 1);
});
page.on('response', r => r.status() >= 400 && !r.url().endsWith('.ico') && failed.add(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`));
page.on('pageerror', e => failed.add(`PAGEERROR ${e.message.slice(0, 160)}`));
const at = () => page.url().replace(new URL(base).origin, '');
const settle = async () => { await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(800); };
const step = async (name, fn) => {
  try { await fn(); await settle(); console.log(`${name}: ${at()}`); }
  catch (e) { console.log(`${name}: FAILED ${e.message.split('\n')[0].slice(0, 160)} at ${at()}`); }
};

await step('not signed in, hard load of /websites', () => page.goto(`${base}/websites`));
await step('sign in', async () => {
  await page.locator('[data-test=input-username] input').fill('admin');
  await page.locator('[data-test=input-password] input').fill('umami-local-admin');
  await page.locator('[data-test=button-submit]').click();
  await page.waitForURL(u => !u.pathname.includes('/login'));
});
await step('to a website by its link', () => page.locator('a[href*="/websites/"]').first().click());
await step('language by the address', () => page.goto(`${base}/websites?locale=de-DE`));
console.log('  html lang', await page.evaluate(() => document.documentElement.lang), 'stored', await page.evaluate(() => localStorage.getItem('umami.locale')));
await step('hard load of the preferences', () => page.goto(`${base}/settings/preferences`));
await step('logout', () => page.goto(`${base}/logout`));
await step('a page after the logout', () => page.goto(`${base}/dashboard`));
console.log('API requests by address', JSON.stringify([...hosts]));
console.log('outside the base path:', [...outside].slice(0, 8).join(', ') || 'none');
console.log('failed:', [...failed].slice(0, 8).join(', ') || 'none');
await browser.close();
