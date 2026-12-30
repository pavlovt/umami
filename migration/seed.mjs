// Seeds a running local Umami (port 3100) with what the smoke flows need. Safe to run again.
// Local test values only. Website data comes from the app's own `scripts/seed-data.ts`.
import { execSync } from 'node:child_process';

const base = process.env.BASE_URL ?? 'http://localhost:3100';
export const admin = { username: 'admin', password: 'umami-local-admin' };
export const second = { username: 'second', password: 'umami-local-second' };

async function call(path, token, data, method = data ? 'POST' : 'GET') {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: data && JSON.stringify(data),
  });
  return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
}

async function login({ username, password }) {
  return (await call('/auth/login', null, { username, password })).body?.token;
}

async function must(promise) {
  const res = await promise;
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

let token = await login(admin);
if (!token) {
  // A fresh database has admin/umami and covers every page until the password is replaced.
  const initial = await login({ username: 'admin', password: 'umami' });
  await must(
    call('/me/password', initial, { currentPassword: 'umami', newPassword: admin.password }),
  );
  token = await login(admin);
}
console.log('admin ready');

const users = await must(call('/admin/users?pageSize=100', token));
if (!users.data.some(u => u.username === second.username)) {
  await must(call('/users', token, { ...second, role: 'user' }));
}
console.log('second user ready');

const sites = async () => (await must(call('/websites?pageSize=100', token))).data;
if (!(await sites()).some(w => w.name === 'Demo SaaS')) {
  execSync('node node_modules/tsx/dist/cli.mjs scripts/seed-data.ts --days 30', { stdio: 'inherit' });
}
const all = await sites();
const saas = all.find(w => w.name.includes('SaaS'));
if (!saas) throw new Error('The demo sites are missing');
console.log('sites:', all.map(w => w.name).join(', '));

const teams = await must(call('/teams?pageSize=100', token));
if (!teams.data.some(t => t.name === 'Seed team')) {
  await must(call('/teams', token, { name: 'Seed team' }));
}

const boards = await must(call('/boards?pageSize=100', token));
if (!boards.data.some(b => b.name === 'Seed board')) {
  await must(call('/boards', token, { type: 'open', name: 'Seed board', parameters: {} }));
}

const goals = await must(call(`/websites/${saas.id}/goals?pageSize=100`, token));
if (!(goals.data ?? goals).some(g => g.name === 'Seed goal')) {
  await must(
    call(`/websites/${saas.id}/goals`, token, {
      name: 'Seed goal',
      parameters: { type: 'path', value: '/pricing' },
    }),
  );
}

const links = await must(call('/links?pageSize=100', token));
if (!links.data.some(l => l.name === 'Seed link')) {
  await must(
    call('/links', token, {
      name: 'Seed link',
      url: 'https://example.com/',
      slug: 'seedlink01',
    }),
  );
}
console.log('seed done');
