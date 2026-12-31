// node migration/attacks/b4/lib-query-account.mjs
// docs/re-runes.md, "resource or query": "Two accounts in one tab | clear() at sign-out | kept apart by the
// key of the cache" and "A query needs none of it". With the token in `headers` of createClient:
import http from 'node:http';
globalThis.window = globalThis;
globalThis.document = { hidden: false, visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
const { createClient } = await import('torioki');
const { bind } = await import('torioki/re-runes/react');
let hits = 0;
const server = http.createServer((q, r) => { hits++; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(q.headers.authorization)); });
await new Promise(r => server.listen(0, r));
for (const [name, cache] of [['no scope', {}], ['vary authorization', v => ({ vary: ['authorization'] })], ['scope: () => token', s => ({ scope: () => s.token })]]) {
  for (const kind of ['query', 'resource']) {
    const s = { token: 'A' }; hits = 0;
    const api = createClient({ baseURL: `http://127.0.0.1:${server.address().port}`, headers: () => ({ authorization: s.token }), cache: { shared: false, ...(typeof cache === 'function' ? cache(s) : cache) } });
    const b = bind(api); const source = () => ({ url: '/me', cache: { staleTime: 60_000 } });
    const one = b[kind](source); const first = await one.load();
    s.token = 'B';
    const same = await one.load(); const two = b[kind](source); const fresh = await two.load();
    console.log(name.padEnd(20), kind.padEnd(9), 'A read', first, '| after the switch: same object', same, '| new object', fresh, '| requests', hits);
  }
}
server.close(); process.exit(0);
