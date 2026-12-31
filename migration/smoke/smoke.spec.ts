import { expect, type Page, test } from '@playwright/test';
import {
  admin,
  api,
  choose,
  cleanUp,
  createWebsite,
  metric,
  metricValue,
  row,
  second,
  sendPageview,
  signedIn,
  signIn,
  tokenFor,
  websiteId,
} from './helpers';

test.beforeAll(cleanUp);
test.afterEach(cleanUp);

const site = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

test('sign in: a wrong password is refused, the right one opens the websites', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('input-username').locator('input').fill(admin.username);
  await page.getByTestId('input-password').locator('input').fill('wrong-password');
  await page.getByTestId('button-submit').click();
  await expect(page.getByText(/incorrect/i)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);

  await signIn(page, admin);
  await expect(site(page, 'Demo SaaS')).toBeVisible();
  await expect(site(page, 'Demo Blog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'admin' }).first()).toBeVisible();

  // The token is kept: a reload does not ask again.
  await page.reload();
  await expect(site(page, 'Demo SaaS')).toBeVisible();
});

test('websites list: search narrows the rows and paging moves through them', async ({
  page,
  context,
}) => {
  for (let i = 1; i <= 23; i++) await createWebsite(`page ${String(i).padStart(2, '0')}`);
  await signedIn(context);
  await page.goto('/websites');
  await expect(page.getByText('25 records')).toBeVisible();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  const links = page.getByRole('table').getByRole('link');
  await expect(links).toHaveCount(20);
  const first = await links.allTextContents();

  await page.getByText('Page 1 of 2').locator('xpath=..').getByRole('button').last().click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(links).toHaveCount(5);
  const last = await links.allTextContents();
  expect(new Set([...first, ...last]).size).toBe(25);

  // Back to a page that is already in the cache.
  await page.getByText('Page 2 of 2').locator('xpath=..').getByRole('button').first().click();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await expect.poll(() => links.allTextContents()).toEqual(first);

  await page.getByRole('searchbox', { name: 'Search' }).fill('page 07');
  await expect(page.getByText('1 record', { exact: true })).toBeVisible();
  await expect(links).toHaveText(['Smoke page 07']);
  await page.getByRole('searchbox', { name: 'Search' }).fill('no such site');
  await expect(links).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search' }).fill('');
  await expect(page.getByText('25 records')).toBeVisible();
});

test('website: create, edit and delete show in the list without a reload', async ({
  page,
  context,
}) => {
  await signedIn(context);
  await page.goto('/websites');
  await expect(page.getByText('2 records')).toBeVisible();

  await page.getByRole('button', { name: 'Add website' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Smoke site');
  await dialog.getByRole('textbox', { name: 'Domain' }).fill('smoke.example.com');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('3 records')).toBeVisible();
  await expect(row(page, 'Smoke site')).toContainText('smoke.example.com');

  await row(page, 'Smoke site').getByRole('button').last().click();
  await expect(page).toHaveURL(/\/websites\/[^/]+\/settings/);
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await expect(name).toHaveValue('Smoke site');
  await name.fill('Smoke site renamed');
  await page.getByRole('textbox', { name: 'Domain' }).fill('renamed.example.com');
  await page.getByRole('button', { name: 'Save' }).click();
  // The header reads the website from the provider, so it changes only when that is refetched.
  await expect(page.getByRole('heading', { name: 'Smoke site renamed' })).toBeVisible();

  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Websites', exact: true }).click();
  await expect(row(page, 'Smoke site renamed')).toContainText('renamed.example.com');

  await row(page, 'Smoke site renamed').getByRole('button').last().click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await dialog.getByRole('textbox').fill('DELETE');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/websites$/);
  await expect(page.getByText('2 records')).toBeVisible();
  await expect(row(page, 'Smoke site')).toHaveCount(0);
});

// The figures on the page must be the ones the API gives for the period the page asked for.
async function expectStatsFromApi(page: Page, action: () => Promise<unknown>, days: number) {
  const request = page.waitForRequest(r => {
    const url = new URL(r.url());
    const span = Number(url.searchParams.get('endAt')) - Number(url.searchParams.get('startAt'));
    return /\/api\/websites\/[^/]+\/stats$/.test(url.pathname) && Math.round(span / 864e5) === days;
  });
  await action();
  const url = new URL((await request).url());
  const stats = await api(url.pathname.replace('/api', '') + url.search, await tokenFor(admin));
  await expect(metric(page, 'Visitors')).toHaveAttribute('title', String(stats.visitors));
  await expect(metric(page, 'Views')).toHaveAttribute('title', String(stats.pageviews));
  return stats as { visitors: number; pageviews: number };
}

test('overview: the date range changes the figures, and back restores them', async ({
  page,
  context,
}) => {
  await signedIn(context);
  const id = await websiteId('Demo SaaS');
  const day = await expectStatsFromApi(page, () => page.goto(`/websites/${id}`), 1);
  expect(day.visitors).toBeGreaterThan(0);
  await expect(site(page, '/pricing')).toBeVisible();

  const week = await expectStatsFromApi(
    page,
    () => choose(page, 'Last 24 hours', 'Last 7 days'),
    8, // today and the seven days before it
  );
  expect(week.visitors).toBeGreaterThan(day.visitors);
  await expect(page).toHaveURL(/date=7day/);

  // The chosen range stays when another tab of the website opens.
  await page.getByRole('button', { name: 'Sessions', exact: true }).click();
  await expect(page).toHaveURL(/\/sessions\?.*date=7day/);
  await expect(page.locator('button').filter({ hasText: 'Last 7 days' }).last()).toBeVisible();

  await page.goBack();
  await expect(metric(page, 'Visitors')).toHaveAttribute('title', String(week.visitors));
  await page.goBack();
  await expect(metric(page, 'Visitors')).toHaveAttribute('title', String(day.visitors));
  await expect(page.locator('button').filter({ hasText: 'Last 24 hours' }).last()).toBeVisible();
});

test('overview: a filter narrows the figures and removing it restores them', async ({
  page,
  context,
}) => {
  await signedIn(context);
  await page.goto(`/websites/${await websiteId('Demo SaaS')}?date=7day`);
  const all = await metricValue(page, 'Visitors');
  expect(all).toBeGreaterThan(0);
  await expect(site(page, '/signup')).toBeVisible();

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Filter' });
  await dialog.getByRole('option', { name: 'Path' }).click();
  await dialog.getByRole('button', { name: 'Select an item' }).click();
  await page.getByRole('menuitemcheckbox', { name: '/pricing', exact: true }).click();
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(page).toHaveURL(/path=eq\.%2Fpricing/);
  await expect(site(page, '/signup')).toBeHidden();
  await expect(site(page, '/pricing')).toBeVisible();
  const some = await metricValue(page, 'Visitors');
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all);

  // A reload keeps the filter: it is in the address.
  await page.reload();
  await expect(metric(page, 'Visitors')).toHaveAttribute('title', String(some));

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await dialog.getByRole('button', { name: 'Reset' }).click();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(site(page, '/signup')).toBeVisible();
  await expect(metric(page, 'Visitors')).toHaveAttribute('title', String(all));
});

test('realtime: a new visit appears by itself', async ({ page, context }) => {
  const id = await createWebsite('realtime');
  await sendPageview(id, '/smoke-first');
  await signedIn(context);
  await page.goto(`/websites/${id}/realtime`);
  await expect(site(page, '/smoke-first').first()).toBeVisible();
  await expect(metric(page, 'Views')).toHaveAttribute('title', '1');
  await expect(metric(page, 'Visitors')).toHaveAttribute('title', '1');

  await sendPageview(id, '/smoke-second');
  // No click and no reload: the page asks again every 10 seconds.
  await expect(site(page, '/smoke-second').first()).toBeVisible();
  await expect(metric(page, 'Views')).toHaveAttribute('title', '2');
  await expect(metric(page, 'Visitors')).toHaveAttribute('title', '1');
});

async function expectPaging(page: Page) {
  const rows = page.getByRole('tabpanel').getByRole('row');
  const pager = page.getByText(/^Page \d+ of [\d,]+$/);
  await expect(pager).toHaveText(/^Page 1 of/);
  await expect(rows).toHaveCount(21); // 20 and the header
  const keys = () =>
    rows
      .locator('a[href*="session="]')
      .evaluateAll(all =>
        all.map(a => new URL((a as HTMLAnchorElement).href).searchParams.get('session')).join(),
      );
  const first = await keys();
  expect(first).not.toBe('');

  await pager.locator('xpath=..').getByRole('button').last().click();
  await expect(pager).toHaveText(/^Page 2 of/);
  await expect(page).toHaveURL(/page=2/);
  await expect.poll(keys).not.toBe(first);
  await expect(rows).toHaveCount(21);

  await pager.locator('xpath=..').getByRole('button').first().click();
  await expect(pager).toHaveText(/^Page 1 of/);
  await expect.poll(keys).toBe(first);
}

test('sessions: paging shows other rows', async ({ page, context }) => {
  await signedIn(context);
  await page.goto(`/websites/${await websiteId('Demo SaaS')}/sessions?date=7day`);
  await expectPaging(page);
});

test('events: paging shows other rows', async ({ page, context }) => {
  await signedIn(context);
  await page.goto(`/websites/${await websiteId('Demo SaaS')}/events?date=7day`);
  await page.getByRole('tab', { name: 'Activity' }).click();
  await expectPaging(page);
});

test('goals: create, edit and delete', async ({ page, context }) => {
  await signedIn(context);
  await page.goto(`/websites/${await websiteId('Demo SaaS')}/goals`);
  await expect(page.getByText('Seed goal')).toBeVisible();

  await page.getByRole('button', { name: 'Goal', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Goal' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Smoke goal');
  await dialog.getByRole('combobox').last().fill('/signup');
  await page.getByRole('option', { name: '/signup', exact: true }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  const card = page.getByText('Smoke goal', { exact: true }).locator('xpath=ancestor::*[4]');
  await expect(card).toContainText('/signup');
  await expect(card.getByTitle(/^\d+ \/ \d+$/)).toBeVisible();

  await card.locator('[data-slot=menu-trigger]').click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Smoke goal');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Smoke goal renamed');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Smoke goal renamed', { exact: true })).toBeVisible();
  await expect(page.getByText('Smoke goal', { exact: true })).toHaveCount(0);

  await page
    .getByText('Smoke goal renamed', { exact: true })
    .locator('xpath=ancestor::*[4]')
    .locator('[data-slot=menu-trigger]')
    .click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Smoke goal renamed')).toHaveCount(0);
  await expect(page.getByText('Seed goal')).toBeVisible();
});

test('boards: create, edit and delete', async ({ page, context }) => {
  await signedIn(context);
  await page.goto('/boards');
  await expect(row(page, 'Seed board')).toBeVisible();

  await page.getByRole('button', { name: 'Add board' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Smoke board');
  await dialog.getByRole('textbox', { name: 'Description' }).fill('Made by a flow');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Smoke board' })).toBeVisible();

  await page.getByRole('button', { name: 'Boards', exact: true }).click();
  await expect(page.getByText('2 records')).toBeVisible();
  await expect(row(page, 'Smoke board')).toContainText('Made by a flow');

  await row(page, 'Smoke board').getByRole('button', { name: 'Edit' }).click();
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await expect(name).toHaveValue('Smoke board');
  await name.fill('Smoke board renamed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Smoke board renamed' })).toBeVisible();
  await page.getByRole('button', { name: 'Boards', exact: true }).click();
  await expect(row(page, 'Smoke board renamed')).toContainText('Made by a flow');

  await row(page, 'Smoke board renamed').getByRole('button').last().click();
  await expect(dialog).toContainText('Smoke board renamed');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('1 record', { exact: true })).toBeVisible();
  await expect(row(page, 'Smoke board')).toHaveCount(0);
  await expect(row(page, 'Seed board')).toBeVisible();
});

test('links: create, edit and delete', async ({ page, context }) => {
  await signedIn(context);
  await page.goto('/links');
  await expect(row(page, 'Seed link')).toBeVisible();

  await page.getByRole('button', { name: 'Add link' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Smoke link');
  await dialog.getByRole('textbox', { name: 'Destination URL' }).fill('https://example.com/smoke');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, 'Smoke link')).toContainText('https://example.com/smoke');
  await expect(page.getByText('2 records')).toBeVisible();

  await row(page, 'Smoke link').getByRole('button', { name: 'Edit' }).click();
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await expect(name).toHaveValue('Smoke link');
  await name.fill('Smoke link renamed');
  await page
    .getByRole('textbox', { name: 'Destination URL' })
    .fill('https://example.com/smoke-renamed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Smoke link renamed' })).toBeVisible();

  await page.getByRole('button', { name: 'Links', exact: true }).click();
  await expect(row(page, 'Smoke link renamed')).toContainText('https://example.com/smoke-renamed');

  await row(page, 'Smoke link renamed').getByRole('button').last().click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('1 record', { exact: true })).toBeVisible();
  await expect(row(page, 'Smoke link')).toHaveCount(0);
});

test('teams: create, open and delete', async ({ page, context }) => {
  await signedIn(context);
  await page.goto('/settings/teams');
  await expect(row(page, 'Seed team')).toBeVisible();

  await page.getByRole('button', { name: 'Create team' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Smoke team');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('2 records')).toBeVisible();
  await expect(row(page, 'Smoke team')).toContainText('admin');

  await site(page, 'Smoke team').click();
  await expect(page.getByRole('heading', { name: 'Smoke team' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Access code' })).toHaveValue(/^team_/);
  await expect(row(page, 'Team owner')).toContainText('admin');

  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await dialog.getByRole('textbox').fill('DELETE');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  // Where the page should go next is the subject of the flow below.
  await expect(page).not.toHaveURL(/\/teams\/./);
  await page.waitForLoadState('networkidle');
  // Without a load, so the list comes from the same cache.
  await page.getByRole('button', { name: 'admin' }).first().click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Teams', exact: true }).click();
  await expect(page.getByText('1 record', { exact: true })).toBeVisible();
  await expect(row(page, 'Smoke team')).toHaveCount(0);
});

// Fails today, because of the app: TeamManage asks for /settings/teams, but deleting also refetches the
// team, the 404 makes App.tsx call router.replace('/') and the user lands on /websites. When this
// starts to pass on the dev server, the app got better: remove the `fail`. A production build passes it
// today, so set SMOKE_PRODUCTION=1 when the suite runs against `next start`.
test('teams: deleting a team returns to the list of teams', async ({ page, context }) => {
  const team = await api('/teams', await tokenFor(admin), { name: 'Smoke team to delete' });
  await signedIn(context);
  await page.goto(`/settings/teams/${(Array.isArray(team) ? team[0] : team).id}`);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('DELETE');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page).not.toHaveURL(/\/teams\/./);
  await expect.poll(() => new URL(page.url()).pathname).not.toBe('/');
  await page.waitForLoadState('networkidle');
  // Only this check may fail: an error before this line is a real failure.
  test.fail(!process.env.SMOKE_PRODUCTION, 'the 404 of the deleted team redirects to /websites');
  expect(new URL(page.url()).pathname).toBe('/settings/teams');
});

const settings = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(Object.entries(localStorage).filter(([key]) => key !== 'umami.auth')),
  );

test('preferences: choices are applied at once and survive a reload', async ({ page, context }) => {
  await signedIn(context);
  await page.goto('/settings/preferences');
  await choose(page, 'Last 24 hours', 'Last 30 days');
  await page.locator('button').filter({ hasText: 'Europe/Sofia' }).last().click();
  await page.getByRole('searchbox').last().fill('Tokyo');
  await page.getByRole('option', { name: 'Asia/Tokyo' }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  await choose(page, 'English (US)', 'Français');

  const check = async () => {
    await expect(page.getByRole('heading', { name: 'Préférences' })).toBeVisible();
    await expect(page.locator('button').filter({ hasText: '30 derniers jours' })).toBeVisible();
    await expect(page.locator('button').filter({ hasText: 'Asia/Tokyo' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('lang', /^fr/);
  };
  await check();
  const saved = await settings(page);
  await page.reload();
  await check();
  expect(await settings(page)).toEqual(saved);
  expect(saved).toEqual({
    'umami.date-range': '"30day"',
    'umami.timezone': '"Asia/Tokyo"',
    'umami.locale': '"fr-FR"',
    theme: 'dark',
  });
});

test('settings stored by an earlier version are applied on load', async ({ page, context }) => {
  const id = await createWebsite('stored settings');
  await sendPageview(id, '/smoke-stored');
  await signedIn(context);
  await context.addInitScript(() => {
    localStorage.setItem('umami.locale', '"de-DE"');
    localStorage.setItem('umami.timezone', '"Asia/Tokyo"');
    localStorage.setItem('umami.date-range', '"7day"');
    localStorage.setItem('umami.timeFormat', '"12h"');
    // The theme is kept by @umami/react-zen, under its own key and not as JSON.
    localStorage.setItem('theme', 'dark');
  });
  const pageviews = page.waitForRequest(r => new URL(r.url()).pathname.endsWith('/pageviews'));
  await page.goto(`/websites/${await websiteId('Demo SaaS')}`);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('lang', /^de/);
  await expect(page.locator('button').filter({ hasText: 'Letzten 7 Tage' }).last()).toBeVisible();
  const query = new URL((await pageviews).url()).searchParams;
  expect(query.get('timezone')).toBe('Asia/Tokyo');
  expect(Math.round((Number(query.get('endAt')) - Number(query.get('startAt'))) / 864e5)).toBe(8);
  expect(await metricValue(page, 'Besucher')).toBeGreaterThan(0);

  // The time of a visit is in the stored timezone and time format: 5:07:09 and a day period, where
  // German alone gives 17:07:09.
  const { data } = await api(
    `/websites/${id}/sessions?startAt=0&endAt=${Date.now() + 1000}&pageSize=1`,
    await tokenFor(admin),
  );
  const time = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', timeStyle: 'medium' })
    .format(new Date(data[0].firstAt))
    .split(/\s/)[0];
  await page.goto(`/websites/${id}/realtime`);
  await expect(page.getByText(new RegExp(`^${time} \\D+$`)).first()).toBeVisible();
});

test('two tabs: each keeps its own state until it is loaded again', async ({ page, context }) => {
  await signedIn(context);
  await page.goto('/websites');
  await expect(page.getByText('2 records')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/websites');
  await expect(other.getByText('2 records')).toBeVisible();

  await page.getByRole('button', { name: 'Add website' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Name' }).fill('Smoke two tabs');
  await page.getByRole('dialog').getByRole('textbox', { name: 'Domain' }).fill('smoke.example.com');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('3 records')).toBeVisible();

  // Today nothing is sent between tabs and focus does not refetch.
  await other.bringToFront();
  await other.waitForTimeout(2000);
  await expect(other.getByText('2 records')).toBeVisible();
  await other.reload();
  await expect(other.getByText('3 records')).toBeVisible();
  await expect(row(other, 'Smoke two tabs')).toBeVisible();

  // The same for a setting: the other tab takes it on its next load.
  await page.goto('/settings/preferences');
  await choose(page, 'English (US)', 'Français');
  await expect(page.getByRole('heading', { name: 'Préférences' })).toBeVisible();
  await expect(other.getByRole('heading', { name: 'Websites' })).toBeVisible();
  await other.reload();
  await expect(other.getByRole('heading', { name: 'Sites' })).toBeVisible();
});

test('share link: a visitor without an account sees the website and nothing else', async ({
  page,
  context,
  browser,
}) => {
  await signedIn(context);
  const id = await createWebsite('shared');
  await sendPageview(id, '/smoke-shared');
  await page.goto(`/websites/${id}/settings`);
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Share' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Smoke share');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Smoke share', { exact: true })).toBeVisible();
  const href = await page.getByRole('link', { name: /\/share\// }).getAttribute('href');

  const visitor = await browser.newContext();
  const shared = await visitor.newPage();
  await shared.goto(href as string);
  await expect(shared.getByRole('heading', { name: 'Smoke shared' })).toBeVisible();
  await expect(metric(shared, 'Views')).toHaveAttribute('title', '1');
  await expect(site(shared, '/smoke-shared')).toBeVisible();
  await expect(shared.getByRole('button', { name: 'Events', exact: true })).toBeVisible();
  await expect(shared.getByRole('button', { name: 'Sessions', exact: true })).toHaveCount(0);
  await expect(shared.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);

  // The share does not sign the visitor in.
  await shared.goto('/websites');
  await expect(shared).toHaveURL(/\/login/);
  await visitor.close();
});

test('sign out and sign in as the other user: nothing of the first user shows', async ({
  page,
}) => {
  await createWebsite('of second', second);
  await signIn(page, admin);
  await expect(site(page, 'Demo SaaS')).toBeVisible();
  await expect(site(page, 'Smoke of second')).toHaveCount(0);
  const id = await websiteId('Demo SaaS');

  await page.getByRole('button', { name: 'admin' }).first().click();
  await page.getByRole('menuitem', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate(() => localStorage.getItem('umami.auth'))).toBeNull();

  await signIn(page, second);
  await expect(site(page, 'Smoke of second')).toBeVisible();
  await expect(page.getByText('1 record', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'second' }).first()).toBeVisible();
  await expect(page.getByText('Demo')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'admin' })).toHaveCount(0);

  await page.goto('/links');
  await expect(page.getByRole('heading', { name: 'Links' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('Seed link')).toHaveCount(0);

  // The first user's website is refused also by its address.
  await page.goto(`/websites/${id}`);
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('Demo SaaS')).toHaveCount(0);
  await expect(metric(page, 'Visitors')).toHaveCount(0);
});
