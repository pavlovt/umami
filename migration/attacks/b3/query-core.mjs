// What master's library does with the same input: @tanstack/query-core, from the pnpm store.
import { pathToFileURL } from 'node:url';
import { readdirSync } from 'node:fs';
const store = 'C:/work/umami/node_modules/.pnpm';
const dir = readdirSync(store).find(d => d.startsWith('@tanstack+query-core'));
globalThis.window ??= globalThis; // or it takes itself for a server and sets no interval
const { QueryClient, QueryObserver, MutationObserver, onlineManager } = await import(
  pathToFileURL(`${store}/${dir}/node_modules/@tanstack/query-core/build/modern/index.js`).href
);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 60_000 } } });
client.mount(); // as QueryClientProvider does
{
  let calls = 0;
  const o = new QueryObserver(client, { queryKey: ['rt'], refetchInterval: 100, queryFn: async () => { calls++; await sleep(120); return calls; } });
  let first; const t = Date.now();
  const off = o.subscribe(r => { if (r.data && !first) first = Date.now() - t; });
  await sleep(600); off();
  console.log('interval 100 ms, answer 120 ms: calls', calls, 'first data after', first, 'ms');
}
{
  onlineManager.setOnline(false);
  let calls = 0;
  const o = new QueryObserver(client, { queryKey: ['off'], queryFn: async () => { calls++; return 'x'; } });
  const off = o.subscribe(() => {});
  await sleep(50);
  const before = o.getCurrentResult();
  console.log('offline: calls', calls, 'status', before.status, 'fetchStatus', before.fetchStatus);
  onlineManager.setOnline(true); await sleep(50);
  console.log('online again: calls', calls, 'data', o.getCurrentResult().data); off();
}
{
  onlineManager.setOnline(false);
  let sent = 0;
  const m = new MutationObserver(client, { mutationFn: async () => { sent++; return 'saved'; } });
  const off = m.subscribe(() => {});
  m.mutate().catch(() => {}); await sleep(50);
  console.log('write offline: sent', sent, 'paused', m.getCurrentResult().isPaused, 'pending', m.getCurrentResult().isPending);
  onlineManager.setOnline(true); await sleep(50);
  console.log('online again: sent', sent, m.getCurrentResult().status); off();
}
{
  const o = new QueryObserver(client, { queryKey: ['err'], queryFn: async () => { throw new Error('failed to fetch'); } });
  let calls = 0; o.setOptions({ queryKey: ['err'], queryFn: async () => { calls++; throw new Error('failed'); } });
  const off = o.subscribe(() => {}); await sleep(30);
  onlineManager.setOnline(false); onlineManager.setOnline(true); await sleep(50);
  console.log('a failed query after offline -> online: calls', calls); off();
}
{
  const m = new MutationObserver(client, { mutationFn: async ([ms, ok]) => { await sleep(ms); if (!ok) throw new Error('no'); return 'yes'; } });
  const a = m.mutate([80, false], {}); const b = m.mutate([20, true], {});
  console.log('two writes at once:', (await Promise.allSettled([a, b])).map(r => r.value ?? `rejected: ${r.reason.message}`).join(' | '));
}
{
  let calls = 0;
  const offs = Array.from({ length: 10 }, () => new QueryObserver(client, { queryKey: ['ten'], refetchInterval: 300, queryFn: async () => { calls++; await sleep(60); return calls; } }).subscribe(() => {}));
  await sleep(100); const first = calls; await sleep(300);
  console.log('ten readers with an interval: calls at first', first, 'at the first tick', calls - first);
  for (const off of offs) off();
}
process.exit(0);
