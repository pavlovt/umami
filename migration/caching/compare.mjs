// The same clicks on the old app (master) and on the new one: what each step asks of the API and what the
// screen shows. Both use the same database. What it makes begins with `c1-` and is deleted at the end.
//   OLD=http://localhost:3131 NEW=http://localhost:3130 node migration/caching/compare.mjs [--json file]
import { writeFileSync } from 'node:fs';
import { chromium, selectors } from '@playwright/test';

const apps = {
  old: process.env.OLD ?? 'http://localhost:3131',
  new: process.env.NEW ?? 'http://localhost:3130',
};
// Local test values, as in `migration/seed.mjs`.
const admin = { username: 'admin', password: 'umami-local-admin' };
const second = { username: 'second', password: 'umami-local-second' };
const LATENCY = 300; // each answer of the API is held this long, so that a loader can be seen
const now = Math.floor(Date.now() / 60_000) * 60_000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function call(path, token, data, method = data ? 'POST' : 'GET') {
  const res = await fetch(`${apps.new}/api${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: data && JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

selectors.setTestIdAttribute('data-test');
const { token } = await call('/auth/login', null, admin);

async function clean() {
  for (const kind of ['websites', 'links']) {
    const { data } = await call(`/${kind}?pageSize=200`, token);
    for (const item of data.filter(one => one.name.startsWith('c1-'))) {
      await call(`/${kind}/${item.id}`, token, undefined, 'DELETE');
    }
  }
}

const demo = (await call('/websites?pageSize=200', token)).data.find(w => w.name === 'Demo SaaS');

// What was there before, by name: the same in both runs.
const known = new Map(
  [
    ...(await call('/websites?pageSize=200', token)).data,
    ...(await call('/links?pageSize=200', token)).data,
  ]
    .filter(one => !one.name.startsWith('c1-'))
    .map(one => [one.id, `:${one.name}`]),
);

async function run(baseURL) {
  await clean();
  const mine = await call('/websites', token, { name: 'c1-site', domain: 'c1.example.com' });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL,
    locale: 'en-US',
    timezoneId: 'Europe/Sofia',
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  await page.clock.install({ time: now });
  let latency = LATENCY;
  await page.route('**/api/**', async route => {
    await sleep(latency);
    await route.continue().catch(() => {});
  });
  await page.addInitScript(() => {
    window.seen = [];
    const look = () => {
      const loaders = document.querySelectorAll('[data-slot="loading"]').length;
      const main = document.body?.innerText.length ?? 0;
      const last = window.seen.at(-1);
      if (last?.loaders !== loaders || Math.abs(last.main - main) > 40) {
        window.seen.push({ at: Math.round(performance.now()), loaders, main });
      }
    };
    new MutationObserver(look).observe(document, { subtree: true, childList: true });
  });
  let log = [];
  const open = new Set();
  const errors = [];
  page.on('request', r => {
    const url = new URL(r.url());
    if (!url.pathname.startsWith('/api/')) return;
    open.add(r);
    log.push({
      r,
      at: Date.now(),
      line: `${r.method()} ${name(decodeURIComponent(url.pathname.slice(4) + url.search))}`,
    });
  });
  const ended = r => open.delete(r);
  page.on('requestfinished', ended);
  page.on('requestfailed', r => {
    ended(r);
    const one = log.find(l => l.r === r);
    if (one) one.line += ' (aborted)';
  });
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));

  // The ids of this run and the time of the clock differ between two runs that do the same.
  const name = text =>
    text
      .replaceAll(mine.id, ':c1')
      .replaceAll(demo.id, ':demo')
      .replace(/\b1[6-9]\d{11}\b/g, ms => `t${((ms - now) / 3_600_000).toFixed(1)}h`)
      .replace(/\b[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/g, id => known.get(id) ?? ':new')
      .replace(/ids=([^&]*)/, (_, ids) => `ids=${ids.split(',').sort()}`)
      .replaceAll(baseURL, ':app')
      .replace(/:app\/q\/\w{9}\b/g, ':app/q/:slug')
      // The two runs are a minute or two apart.
      .replace(/(in |about )*(less than a minute|\d+ (second|minute)s?)( ago)?/g, ':ago');

  const steps = [];
  async function step(title, action, ready) {
    log = [];
    await page
      .evaluate(() => {
        window.seen = [];
      })
      .catch(() => {});
    await action();
    if (ready) await ready().waitFor({ timeout: 30_000 });
    for (let quiet = 0; quiet < 10; ) {
      await sleep(100);
      quiet = open.size ? 0 : quiet + 1;
    }
    const seen = await page.evaluate(() => window.seen);
    const text = name(await page.evaluate(() => document.body.innerText))
      .replace(/\s+/g, ' ')
      .trim();
    // For how long at least one loader was on the screen.
    let loading = 0;
    seen.forEach((one, i) => {
      if (one.loaders && seen[i + 1]) loading += seen[i + 1].at - one.at;
    });
    steps.push({
      title,
      requests: log.map(l => l.line).sort(),
      loaders: Math.max(0, ...seen.map(s => s.loaders)),
      loading,
      text,
    });
  }

  const link = path => page.locator(`a[href="${path}"]:visible`).first();
  const row = text => page.getByRole('table').getByRole('link', { name: text, exact: true });
  const stats = () => page.getByText('Bounce rate').first();
  const later = ms => page.clock.fastForward(ms);
  const tab = async ms => {
    const set = hidden =>
      page.evaluate(value => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => (value ? 'hidden' : 'visible'),
        });
        document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
        if (!value) window.dispatchEvent(new Event('focus'));
      }, hidden);
    await set(true);
    await later(ms);
    await set(false);
  };
  const login = async user => {
    await page.getByTestId('input-username').locator('input').fill(user.username);
    await page.getByTestId('input-password').locator('input').fill(user.password);
    await page.getByTestId('button-submit').click();
  };

  try {
    await page.goto('/login');
    await step(
      'sign in',
      () => login(admin),
      () => row('Demo SaaS'),
    );
    await step('open a website', () => row('Demo SaaS').click(), stats);
    await step(
      'back to the list, within 60 s',
      () => link('/websites').click(),
      () => row('Demo SaaS'),
    );
    await step('the website again, within 60 s', () => row('Demo SaaS').click(), stats);
    await step(
      'the list after 61 s',
      async () => {
        await later(61_000);
        await link('/websites').click();
      },
      () => row('Demo SaaS'),
    );
    await step(
      'the website after 61 s more',
      async () => {
        await later(61_000);
        await row('Demo SaaS').click();
      },
      stats,
    );
    await step('its sessions', () => link(`/websites/${demo.id}/sessions`).click());
    await step('Back of the browser', () => page.goBack(), stats);
    await step('Forward of the browser', () => page.goForward());
    await step('realtime for 25 s', async () => {
      await link(`/websites/${demo.id}/realtime`).click();
      await sleep(1500);
      for (let i = 0; i < 25; i++) {
        await later(1000);
        await sleep(60);
        if (i % 10 === 9) await sleep(900);
      }
    });
    await step(
      'the overview, and 25 s there',
      async () => {
        await link(`/websites/${demo.id}`).click();
        await sleep(1500);
        await later(25_000);
      },
      stats,
    );
    await step('another tab for 10 s', () => tab(10_000), stats);
    await step('another tab for 2 min', () => tab(120_000), stats);
    await step(
      'no connection for 1 s, answers 2 min old',
      async () => {
        await context.setOffline(true);
        await sleep(500);
        await context.setOffline(false);
      },
      stats,
    );
    await step(
      'no connection for 1 s, fresh answers',
      async () => {
        await context.setOffline(true);
        await sleep(500);
        await context.setOffline(false);
      },
      stats,
    );
    await step('to the list, and at once back before the answers', async () => {
      await later(61_000);
      latency = 1500;
      await link(`/websites/${demo.id}/sessions`).click();
      await sleep(500);
      await link(`/websites/${demo.id}`).click();
      await sleep(300);
      await link(`/websites/${demo.id}/sessions`).click();
      await sleep(200);
      latency = LATENCY;
    });
    await step(
      'the list',
      () => link('/websites').click(),
      () => row('c1-site'),
    );
    await step(
      'settings of the c1 website',
      () => page.goto(`/websites/${mine.id}/settings`),
      () => page.getByTestId('input-name'),
    );
    await step(
      'rename it',
      async () => {
        await page.getByRole('textbox', { name: 'Name', exact: true }).fill('c1-renamed');
        await page.getByTestId('button-submit').click();
      },
      () => page.getByRole('heading', { name: 'c1-renamed' }),
    );
    await step(
      'the list shows the new name',
      async () => {
        await page.goto('/websites');
      },
      () => row('c1-renamed'),
    );
    await step(
      'add a website: the list has it',
      async () => {
        await page.getByRole('button', { name: 'Add website' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox', { name: 'Name' }).fill('c1-second');
        await dialog.getByRole('textbox', { name: 'Domain' }).fill('c1b.example.com');
        await dialog.getByRole('button', { name: 'Save' }).click();
      },
      () => row('c1-second'),
    );
    await step('links', () => link('/links').click());
    await step(
      'add a link: the list has it',
      async () => {
        await page.getByRole('button', { name: 'Add link' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox', { name: 'Name' }).fill('c1-link');
        await dialog
          .getByRole('textbox', { name: 'Destination URL' })
          .fill('https://c1.example.com');
        await dialog.getByRole('button', { name: 'Save' }).click();
      },
      () => page.getByText('c1-link').first(),
    );
    await step(
      'the websites, within 60 s',
      () => link('/websites').click(),
      () => row('c1-second'),
    );
    await step(
      'sign out',
      () => page.goto('/logout'),
      () => page.getByTestId('input-username'),
    );
    await step('sign in as another user', () => login(second));
  } catch (error) {
    steps.push({
      title: `STOPPED: ${error.message.split('\n')[0]}`,
      requests: [],
      loaders: 0,
      loading: 0,
      text: '',
    });
    await page.screenshot({ path: process.env.SHOT ?? 'caching-stopped.png' }).catch(() => {});
  }
  await browser.close();
  await clean();
  return { steps, errors };
}

const result = { old: await run(apps.old), new: await run(apps.new) };
const file = process.argv[process.argv.indexOf('--json') + 1];
if (process.argv.includes('--json')) writeFileSync(file, JSON.stringify(result, null, 1));

const minus = (a, b) => {
  const rest = [...b];
  return a.filter(x => {
    const i = rest.indexOf(x);
    if (i >= 0) rest.splice(i, 1);
    return i < 0;
  });
};
let different = 0;
for (let i = 0; i < Math.max(result.old.steps.length, result.new.steps.length); i++) {
  const a = result.old.steps[i] ?? { title: '-', requests: [], text: '' };
  const b = result.new.steps[i] ?? { title: '-', requests: [], text: '' };
  const [gone, more] = [minus(a.requests, b.requests), minus(b.requests, a.requests)];
  // A list without an order comes as the database gives it. Realtime shows the last 30 minutes of the
  // seed, which are fewer in the second run: its text is not compared.
  const words = text => String(text.split(' ').sort());
  const alike = a.title.startsWith('realtime') || words(a.text) === words(b.text);
  const same = !gone.length && !more.length && alike;
  different += !same;
  console.log(
    `${same ? 'same' : 'DIFF'} ${i + 1}. ${a.title}${a.title === b.title ? '' : ` / ${b.title}`}: requests ${a.requests.length}/${b.requests.length}, loaders ${a.loaders}/${b.loaders}, for ${a.loading}/${b.loading} ms${alike ? '' : ', TEXT DIFFERS'}`,
  );
  if (!alike) {
    const at = [...a.text].findIndex((c, j) => c !== b.text[j]);
    const from = Math.max(0, at - 40);
    console.log(
      `     text old: ...${a.text.slice(from, at + 60)}\n     text new: ...${b.text.slice(from, at + 60)}`,
    );
  }
  for (const line of gone) console.log(`     only old: ${line.slice(0, 170)}`);
  for (const line of more) console.log(`     only new: ${line.slice(0, 170)}`);
}
console.log(
  `${different} steps differ; page errors ${result.old.errors.length}/${result.new.errors.length}`,
  ...new Set([...result.old.errors, ...result.new.errors]),
);
