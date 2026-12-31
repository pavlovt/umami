// node migration/attacks/b4/lib-account.mjs
// Does torioki keep two accounts of one client apart when `headers` is a function (a token in
// localStorage), and when an answer of the old token arrives after the switch?
import http from 'node:http';
globalThis.window = globalThis;
globalThis.document = { hidden: false, visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
const { createClient } = await import('torioki');
const { bind } = await import('torioki/re-runes/react');

let hits = [];
const server = http.createServer((req, res) => {
  const who = req.headers.authorization;
  hits.push(`${who} ${req.url}`);
  setTimeout(() => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ who }));
  }, req.url.includes('slow') ? 300 : 5);
});
await new Promise(r => server.listen(0, r));
const baseURL = `http://127.0.0.1:${server.address().port}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const make = (cache = {}) => {
  const state = { token: 'A' };
  const api = createClient({ baseURL, headers: () => ({ authorization: state.token }), cache });
  return { state, api };
};
const S = { cache: { staleTime: 60_000 } };
const show = (name, v) => console.log(name.padEnd(58), JSON.stringify(v), 'hits', JSON.stringify(hits.splice(0)));

{
  const { state, api } = make();
  await api('/me', S); state.token = 'B';
  show('1 plain call after the token changed', await api('/me', S));
}
{
  const { state, api } = make({ vary: ['authorization'] });
  await api('/me', S); state.token = 'B';
  show('2 the same with vary: authorization', await api('/me', S));
}
{
  const { state, api } = make({ scope: () => state.token });
  const { state: s, api: a } = (() => { const st = { token: 'A' }; return { state: st, api: createClient({ baseURL, headers: () => ({ authorization: st.token }), cache: { scope: () => st.token } }) }; })();
  await a('/me', S); s.token = 'B';
  show('3 the same with scope: () => token', await a('/me', S));
}
for (const kind of ['query', 'resource']) {
  const { state, api } = make();
  const b = bind(api);
  const one = b[kind](() => ({ url: '/me', ...S }));
  one.current; await one.load?.().catch?.(() => {}); await wait(50); one.current;
  state.token = 'B';
  const two = b[kind](() => ({ url: '/me', ...S }));
  two.current; await wait(80);
  show(`4 a new ${kind} after the token changed`, two.current);
  await one.refetch?.(); await wait(50);
  show(`4b the old ${kind}, refetch()`, one.current);
  await api.invalidate(); await wait(80);
  show(`4c after invalidate()`, [one.current, two.current]);
}
{
  const { state, api } = make();
  const first = api('/slow', S); await wait(50);
  state.token = 'B';
  const second = api('/slow', S);
  show('5 B asks while A is under way (one request for both?)', [await first, await second]);
}
{
  const { state, api } = make();
  const first = api('/slow', S); await wait(50);
  await api.invalidate(); state.token = 'B';
  await first; 
  show('6 A under way, invalidate(), switch, then B asks', await api('/slow', S));
}
server.close(); process.exit(0);
