// Hard loads with stored settings: hydration messages, page errors, and what of the server's HTML
// React left in place although the props say otherwise (a production build does not warn of it).
// Usage: BASE_URL=http://localhost:3111 node migration/attacks/b2/hydrate.mjs [out.json] [only setting] [only page]
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://localhost:3100';
const [out, onlySetting, onlyPage] = process.argv.slice(2);

async function api(path, token, data) {
  const res = await fetch(`${base}/api${path}`, {
    method: data ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: data && JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

const { token } = await api('/auth/login', null, { username: 'admin', password: 'umami-local-admin' });
const { data: sites } = await api('/websites?pageSize=50', token);
const site = sites.find(s => !/^b\d-/.test(s.name)) ?? sites[0];
const shares = await api(`/websites/${site.id}/shares`, token).catch(() => []);
const slug = (shares.data ?? shares)[0]?.slug ?? 'seedlink01';

const dashboard = { showCharts: false, limit: 3, websiteOrder: [site.id], websiteActive: [site.id], editing: true, isEdited: true };
const settings = {
  none: {},
  german: { 'umami.locale': 'de-DE', 'umami.timezone': 'Asia/Tokyo', 'umami.date-range': '30day' },
  rtl: { 'umami.locale': 'ar-SA', 'umami.time-format': '24h', 'umami.date-range': '90day' },
  dark: { 'umami.theme': 'dark', theme: 'dark', 'zen.theme': 'dark', 'share:navCollapsed': true, 'umami.dashboard': dashboard },
  broken: { 'umami.locale': 'xx-XX', 'umami.timezone': 'Not/AZone', 'umami.date-range': 'garbage', 'umami.dashboard': null },
  // Not JSON at all: the text is put there as it is.
  notJson: { 'umami.locale': '\u0000raw:{de', 'umami.dashboard': '\u0000raw:{"limit":' },
};

const w = `/websites/${site.id}`;
const pages = {
  login: '/login',
  root: '/',
  websites: '/websites',
  dashboard: '/dashboard',
  boards: '/boards',
  links: '/links',
  preferences: '/settings/preferences',
  profile: '/settings/profile',
  teams: '/settings/teams',
  users: '/admin/users',
  overview: w,
  overviewDated: `${w}?date=7day&compare=prev`,
  events: `${w}/events`,
  sessions: `${w}/sessions`,
  realtime: `${w}/realtime`,
  compare: `${w}/compare`,
  retention: `${w}/retention`,
  replays: `${w}/replays`,
  siteSettings: `${w}/settings`,
  share: `/share/${slug}`,
  shareLocale: `/share/${slug}?locale=fr-FR`,
};

// Host elements whose DOM differs from the props React has for them: hydration left the server's.
function stale() {
  const found = [];
  for (const el of document.querySelectorAll('body *')) {
    const key = Object.keys(el).find(k => k.startsWith('__reactProps$'));
    if (!key) continue;
    const props = el[key];
    const pairs = { className: 'class', href: 'href', title: 'title', id: 'id', dir: 'dir', lang: 'lang', placeholder: 'placeholder', 'aria-label': 'aria-label', 'data-theme': 'data-theme' };
    for (const [prop, attr] of Object.entries(pairs)) {
      const want = props[prop];
      if (typeof want !== 'string') continue;
      const has = el.getAttribute(attr);
      if (has !== want) found.push(`<${el.tagName.toLowerCase()}> ${attr}: DOM ${JSON.stringify(has)?.slice(0, 60)} props ${JSON.stringify(want).slice(0, 60)}`);
    }
    if (typeof props.children === 'string' && el.textContent !== props.children && !/^[\d.,%]*$/.test(props.children)) { // not an animated number
      found.push(`<${el.tagName.toLowerCase()}> text: DOM ${el.textContent.slice(0, 40)} props ${props.children.slice(0, 40)}`);
    }
  }
  return found;
}

const browser = await chromium.launch();
const results = {};
for (const [name, stored] of Object.entries(settings)) {
  if (onlySetting && onlySetting !== name) continue;
  for (const [pageName, path] of Object.entries(pages)) {
    if (onlyPage && onlyPage !== pageName) continue;
    const context = await browser.newContext({ timezoneId: 'Europe/Sofia', viewport: { width: 1300, height: 900 } });
    await context.addInitScript(
      ([token, stored, anonymous]) => {
        if (!anonymous) localStorage.setItem('umami.auth', JSON.stringify(token));
        for (const [k, v] of Object.entries(stored)) {
          localStorage.setItem(k, typeof v === 'string' && v.startsWith('\u0000raw:') ? v.slice(5) : k === 'theme' || k === 'zen.theme' ? v : JSON.stringify(v));
        }
      },
      [token, stored, pageName === 'login' || pageName.startsWith('share')],
    );
    const page = await context.newPage();
    const log = [];
    page.on('pageerror', e => log.push(`PAGEERROR ${e.message.slice(0, 220)}`));
    page.on('console', m => {
      const text = m.text();
      if (m.type() === 'error' || /hydrat|re-runes|torioki|server rendered/i.test(text)) {
        if (!/Download the React DevTools|status of 404/.test(text)) log.push(`${m.type()} ${text.replace(/\s+/g, ' ').slice(0, 400)}`);
      }
    });
    const bad = [];
    page.on('response', r => r.status() >= 400 && !r.url().endsWith('.ico') && bad.push(`${r.status()} ${new URL(r.url()).pathname}`));
    try {
      await page.goto(base + path, { waitUntil: 'load', timeout: 90000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(700);
      const state = await page.evaluate(() => ({
        path: location.pathname + location.search,
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        theme: document.documentElement.dataset.theme ?? document.documentElement.className.match(/dark|light/)?.[0],
        text: document.body.innerText.replace(/\s+/g, ' ').trim(),
      }));
      results[`${name}/${pageName}`] = { log, bad, stale: await page.evaluate(stale), ...state };
    } catch (e) {
      results[`${name}/${pageName}`] = { log: [...log, `LOAD ${e.message.slice(0, 200)}`], bad, stale: [], text: '' };
    }
    await context.close();
  }
}
await browser.close();

if (out) writeFileSync(out, JSON.stringify(results, null, 1));
const groups = new Map();
for (const [key, r] of Object.entries(results)) {
  for (const line of [...r.log, ...r.bad.map(b => `HTTP ${b}`), ...r.stale.map(s => `STALE ${s}`)]) {
    const short = line.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>').slice(0, 230);
    if (!groups.has(short)) groups.set(short, []);
    groups.get(short).push(key);
  }
}
console.log(`${base}: ${Object.keys(results).length} loads, ${Object.values(results).filter(r => r.log.length).length} with messages, ${Object.values(results).filter(r => r.stale.length).length} with a stale DOM, ${Object.values(results).filter(r => r.text.length < 20).length} empty`);
for (const [line, keys] of [...groups].sort((a, b) => b[1].length - a[1].length).slice(0, 25)) {
  console.log(`${keys.length}x ${line}\n     ${keys.slice(0, 4).join(', ')}`);
}
