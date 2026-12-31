import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

export type User = { username: string; password: string };

// Local test values, the same as in `migration/seed.mjs`.
export const admin: User = { username: 'admin', password: 'umami-local-admin' };
export const second: User = { username: 'second', password: 'umami-local-second' };

const base = process.env.BASE_URL ?? 'http://localhost:3100';

// Everything the flows create starts with this, so a run also clears what a broken run left.
export const PREFIX = 'Smoke ';

export async function api<T = any>(
  path: string,
  token?: string,
  data?: unknown,
  method = data ? 'POST' : 'GET',
): Promise<T> {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const tokens = new Map<string, string>();

export async function tokenFor(user: User): Promise<string> {
  let token = tokens.get(user.username);
  if (!token) {
    token = (await api<{ token: string }>('/auth/login', undefined, user)).token;
    tokens.set(user.username, token);
  }
  return token;
}

/** Removes everything the flows created, for both users. */
export async function cleanUp() {
  for (const user of [admin, second]) {
    const token = await tokenFor(user);
    for (const kind of ['websites', 'boards', 'links', 'teams']) {
      const { data } = await api(`/${kind}?pageSize=200`, token);
      for (const item of data) {
        if (item.name.startsWith(PREFIX)) {
          await api(`/${kind}/${item.id}`, token, undefined, 'DELETE');
        }
      }
    }
  }
  const token = await tokenFor(admin);
  const id = await websiteId('Demo SaaS');
  const goals = await api(`/websites/${id}/goals?pageSize=200`, token);
  for (const goal of goals.data ?? goals) {
    if (goal.name.startsWith(PREFIX)) {
      await api(`/websites/${id}/goals/${goal.id}`, token, undefined, 'DELETE');
    }
  }
}

export async function websiteId(name: string, user = admin): Promise<string> {
  const { data } = await api('/websites?pageSize=200', await tokenFor(user));
  const site = data.find((w: any) => w.name === name);
  if (!site) throw new Error(`No website "${name}": run migration/seed.mjs`);
  return site.id;
}

export async function createWebsite(name: string, user = admin): Promise<string> {
  const site = await api('/websites', await tokenFor(user), {
    name: PREFIX + name,
    domain: 'smoke.example.com',
  });
  return site.id;
}

/** Sends one pageview the way the tracker does. */
export async function sendPageview(website: string, url: string) {
  const res = await fetch(`${base}/api/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({
      type: 'event',
      payload: {
        website,
        url,
        hostname: 'smoke.example.com',
        language: 'en-US',
        screen: '1440x900',
        title: 'Smoke',
      },
    }),
  });
  expect(res.ok).toBe(true);
}

/** Starts every page of the context signed in, without the login form. */
export async function signedIn(context: BrowserContext, user = admin) {
  await context.addInitScript(
    token => localStorage.setItem('umami.auth', JSON.stringify(token)),
    await tokenFor(user),
  );
}

/** Signs in through the form. */
export async function signIn(page: Page, user: User) {
  if (!page.url().includes('/login')) await page.goto('/login');
  await page.getByTestId('input-username').locator('input').fill(user.username);
  await page.getByTestId('input-password').locator('input').fill(user.password);
  await page.getByTestId('button-submit').click();
  await page.waitForURL(url => url.pathname === '/websites');
}

export const row = (page: Page, name: string | RegExp) =>
  page.getByRole('row').filter({ hasText: name });

/** The raw value of a metric card: it is in the title, the text is rounded and animated. */
export const metric = (page: Page, label: string): Locator =>
  page
    .getByText(label, { exact: true })
    .first()
    .locator('xpath=ancestor::*[2]')
    .locator('div[title]')
    .first();

export async function metricValue(page: Page, label: string): Promise<number> {
  await expect(metric(page, label)).toHaveAttribute('title', /^\d+$/);
  return Number(await metric(page, label).getAttribute('title'));
}

/** Opens the select that shows `current` and chooses `option`. */
export async function choose(page: Page, current: string, option: string) {
  await page.locator('button').filter({ hasText: current }).last().click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
