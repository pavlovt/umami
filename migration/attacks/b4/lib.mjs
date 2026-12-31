// Shared helpers of the B4 (session) attack. Own users and sites only, all named b4-*.
import { chromium } from '@playwright/test';
export const base = process.env.BASE_URL ?? 'http://localhost:3100';
export const admin = { username: 'admin', password: 'umami-local-admin' };
export const one = { username: 'b4-one', password: 'umami-local-admin' };
export const two = { username: 'b4-two', password: 'umami-local-second' };

export async function api(path, token, data, method = data ? 'POST' : 'GET', extra = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...extra },
    body: data && JSON.stringify(data),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${JSON.stringify(body)}`);
  return body;
}
export const login = async u => (await api('/auth/login', null, { username: u.username, password: u.password })).token;

export async function cleanup() {
  const t = await login(admin);
  const { data } = await api('/admin/users?pageSize=200&search=b4-', t);
  for (const u of data.filter(u => u.username.startsWith('b4-'))) {
    const sites = await api(`/users/${u.id}/websites?pageSize=100`, t).catch(() => ({ data: [] }));
    for (const s of sites.data) await api(`/websites/${s.id}`, t, undefined, 'DELETE').catch(e => console.log(e.message));
    await api(`/users/${u.id}`, t, undefined, 'DELETE').catch(e => console.log(e.message));
  }
  const teams = await api('/admin/teams?pageSize=200&search=b4-', t);
  for (const x of teams.data.filter(x => x.name.startsWith('b4-'))) await api(`/teams/${x.id}`, t, undefined, 'DELETE').catch(e => console.log(e.message));
}

export async function setup() {
  await cleanup();
  const t = await login(admin);
  const out = {};
  for (const u of [one, two]) {
    await api('/users', t, { ...u, role: 'user' });
    const token = await login(u);
    const me = await api('/auth/verify', token, {});
    const n = u.username;
    const site = await api('/websites', token, { name: `${n} site`, domain: `${n}.example.com` });
    const site2 = await api('/websites', token, { name: `${n} other`, domain: `${n}-other.example.com` });
    const team = await api('/teams', token, { name: `${n} team` });
    await api('/links', token, { name: `${n} link`, url: 'https://example.com/', slug: `${n}-lnk01` });
    await api('/boards', token, { type: 'open', name: `${n} board`, parameters: {} });
    const all = Object.fromEntries(['overview', 'events', 'sessions', 'realtime'].map(k => [k, true]));
    const full = await api(`/websites/${site.id}/shares`, token, { name: 'b4 full', parameters: all });
    const small = await api(`/websites/${site.id}/shares`, token, { name: 'b4 small', parameters: { overview: true, events: true } });
    const other = await api(`/websites/${site2.id}/shares`, token, { name: 'b4 other', parameters: all });
    out[n] = { id: me.id, token, site: site.id, site2: site2.id, team: team.id ?? team[0]?.id, full: full.slug, small: small.slug, other: other.slug };
  }
  return out;
}

const names = new Map();
export const nameToken = (token, name) => names.set(token, name);
/** Records each API request: who asked (by token), with which share token, and the status. */
export function record(page, tag = '') {
  const log = [];
  page.on('response', async r => {
    const q = r.request();
    if (!r.url().includes('/api/')) return;
    const h = q.headers();
    const auth = (h.authorization ?? '').replace('Bearer ', '');
    log.push(`${tag}${r.status()} ${q.method()} ${r.url().replace(/^.*\/api/, '').slice(0, 75)} as=${names.get(auth) ?? (auth ? auth.slice(0, 6) : '-')}${h['x-umami-share-token'] ? ` share=${h['x-umami-share-token'].slice(-6)}` : ''}`);
  });
  page.on('pageerror', e => log.push(`${tag}PAGEERROR ${e.message.slice(0, 160)}`));
  log.take = () => log.splice(0);
  return log;
}
export const auth = page => page.evaluate(() => JSON.parse(localStorage.getItem('umami.auth')));
export async function signIn(page, u) {
  if (!page.url().includes('/login')) await page.goto(`${base}/login`);
  await page.locator('[data-test=input-username] input').fill(u.username);
  await page.locator('[data-test=input-password] input').fill(u.password);
  await page.locator('[data-test=button-submit]').click();
  await page.waitForURL(url => url.pathname === '/websites', { timeout: 60000 });
  const t = await auth(page);
  nameToken(t, u.username);
}
/** Which of the two users' things the page shows. */
export async function shows(page, wait = 2500) {
  await page.waitForTimeout(wait);
  const text = await page.locator('body').innerText().catch(() => '');
  const found = [...new Set(text.match(/b4-(one|two)( (site|other|team|link|board))?/g) ?? [])].sort();
  return { url: page.url().replace(base, ''), found, blank: text.trim().length < 3 };
}
export const soft = (page, path) => page.evaluate(p => window.next.router.push(p), path);
export const launch = opts => chromium.launch({ headless: true, ...opts });
export const ctxOpts = { viewport: { width: 1440, height: 1000 }, locale: 'en-US' };
