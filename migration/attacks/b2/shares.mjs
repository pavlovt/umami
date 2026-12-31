// Makes (or with `clean` removes) two shares named b2-*, for hydrate.mjs and leak.mjs.
const base = process.env.BASE_URL ?? 'http://localhost:3100';
const call = async (path, token, data, method = data ? 'POST' : 'GET') => {
  const res = await fetch(`${base}/api${path}`, { method, headers: { 'Content-Type': 'application/json', authorization: `Bearer ${token}` }, body: data && JSON.stringify(data) });
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${await res.text()}`);
  return res.json();
};
const { token } = await call('/auth/login', '', { username: 'admin', password: 'umami-local-admin' });
const { data: sites } = await call('/websites?pageSize=50', token);
for (const site of sites.slice(0, 2)) {
  if (process.argv[2] === 'clean') {
    const list = await call(`/websites/${site.id}/shares`, token);
    for (const s of (list.data ?? list).filter(s => s.name.startsWith('b2-'))) {
      await call(`/share/id/${s.id}`, token, undefined, 'DELETE');
      console.log('removed', s.slug);
    }
  } else {
    const parameters = Object.fromEntries(['overview', 'events', 'sessions', 'realtime'].map(k => [k, true]));
    const share = await call(`/websites/${site.id}/shares`, token, { name: `b2-${site.name}`, parameters });
    console.log(site.name, share.slug);
  }
}
