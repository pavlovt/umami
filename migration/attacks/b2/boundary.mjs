// What happens when a Server Component or a route handler imports a rune file. Adds pages to a clone
// (never to the repository itself), starts its dev server, asks, stops it and removes the pages.
// Usage: node migration/attacks/b2/boundary.mjs <clone> [port]
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const clone = path.resolve(process.argv[2] ?? '');
const port = process.argv[3] ?? '3114';
if (!process.argv[2] || clone === process.cwd()) throw new Error('give the folder of a clone');
const dir = path.join(clone, 'src/app/b2');

const files = {
  'direct/page.tsx': `import { app } from '@/store/app.rune';
import { dashboard } from '@/store/dashboard.rune';
export default function Page() { return <p id="b2">direct {app.locale} {String(dashboard.current.limit)}</p>; }`,
  'noclient/Part.tsx': `import { useLocale } from '@/components/hooks/useLocale';
export function Part() { const { locale } = useLocale(); return <p id="b2">part {locale}</p>; }`,
  'noclient/page.tsx': `import { Part } from './Part';
export default function Page() { return <Part />; }`,
  'client/Shown.tsx': `'use client';
import { app } from '@/store/app.rune';
export function Shown() { return <p id="b2">client {app.user?.username ?? 'nobody'} {app.locale}</p>; }`,
  'client/page.tsx': `import { Shown } from './Shown';
export default function Page() { return <Shown />; }`,
  'api/route.ts': `import { api } from '@/lib/api.rune';
import { app, setUser } from '@/store/app.rune';
export async function GET(request: Request) {
  const before = app.user?.username ?? null;
  const name = new URL(request.url).searchParams.get('name');
  if (name) setUser({ username: name });
  const answer = await api.get('/me').then(() => 'ok', e => String(e));
  return Response.json({ before, answer });
}`,
};
for (const [name, text] of Object.entries(files)) {
  mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
  writeFileSync(path.join(dir, name), text);
}

let log = '';
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--turbo', '-p', port], {
  cwd: clone,
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
});
server.stdout.on('data', d => (log += d));
server.stderr.on('data', d => (log += d));

try {
  for (let i = 0; i < 60 && !log.includes('Ready'); i++) await new Promise(r => setTimeout(r, 500));
  for (const url of ['direct', 'client', 'api?name=one', 'api?name=two', 'client', 'direct', 'noclient']) {
    const from = log.length;
    const res = await fetch(`http://localhost:${port}/b2/${url}`, { signal: AbortSignal.timeout(60_000) }).catch(e => ({ status: String(e), text: () => '' }));
    const text = await res.text();
    const shown = text.match(/<p id="b2">(.*?)<\/p>/)?.[1].replace(/<!-- -->/g, '') ?? (text.startsWith('{') ? text : '(no such element)');
    await new Promise(r => setTimeout(r, 300));
    const said = log.slice(from).replace(/\x1b\[[0-9;]*m/g, '').split('\n').filter(l => /rror|re-runes|torioki|warn/i.test(l));
    console.log(`${url}: ${res.status} ${shown.slice(0, 200)}\n   ${said.slice(0, 3).map(l => l.trim().slice(0, 260)).join('\n   ')}`);
  }
} finally {
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
