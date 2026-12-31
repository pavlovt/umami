// Server HTML of many pages, alone and among many requests of others at once: the same address must
// give the same HTML whoever asked before, and nobody's token, share or name may be in it.
// Usage: BASE_URL=http://localhost:3111 [PREFIX=/umami] node migration/attacks/b2/leak.mjs
const base = (process.env.BASE_URL ?? 'http://localhost:3111') + (process.env.PREFIX ?? '');

async function api(path, token, data) {
  const res = await fetch(`${base}/api${path}`, {
    method: data ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: data && JSON.stringify(data),
  });
  return res.json();
}
const { token } = await api('/auth/login', null, { username: 'admin', password: 'umami-local-admin' });
const { data: sites } = await api('/websites?pageSize=50', token);
const slugs = [];
for (const s of sites.slice(0, 6)) {
  const list = await api(`/websites/${s.id}/shares`, token);
  for (const x of list.data ?? list) if (x?.slug) slugs.push(x.slug);
}
if (!slugs.length) slugs.push('seedlink01');

const paths = ['/login', '/websites', '/dashboard', '/settings/preferences', '/boards', '/sso?token=visitor-secret-token&url=/x', '/login?locale=ar-SA'];
for (const s of sites.slice(0, 4)) paths.push(`/websites/${s.id}`, `/websites/${s.id}/events?date=7day`);
for (const s of slugs.slice(0, 6)) paths.push(`/share/${s}`, `/share/${s}/events`);

// What differs between any two answers: ids of the request and the order of chunks.
const clean = html => html.replace(/nonce="[^"]*"/g, '').replace(/"(b|buildId)":"[^"]+"/g, '');
const markup = html => clean(html).replace(/<script[\s\S]*?<\/script>/g, '');
const get = async (path, headers = {}) => {
  const res = await fetch(base + path, { headers, redirect: 'manual' });
  return { status: res.status, html: await res.text() };
};

const alone = new Map();
for (const path of paths) alone.set(path, await get(path));

let differ = 0;
let leaks = 0;
let n = 0;
for (let round = 0; round < 12; round++) {
  await Promise.all(
    paths.flatMap(path =>
      [0, 1, 2].map(async i => {
        const mark = `marker-${round}-${i}-${paths.indexOf(path)}`;
        const { status, html } = await get(path, {
          authorization: `Bearer ${mark}`,
          'x-umami-share-token': mark,
          cookie: `umami.auth=${mark}`,
          'accept-language': ['de', 'ar', 'fr'][i],
        });
        n++;
        const first = alone.get(path);
        if (status !== first.status || markup(html) !== markup(first.html)) {
          if (differ++ < 3) console.log(`DIFFERS ${path} ${status}/${first.status} length ${markup(html).length}/${markup(first.html).length}`);
        }
        const others = html.match(/marker-\d+-\d+-\d+/g) ?? [];
        const foreignSlug = slugs.filter(s => html.includes(s) && !path.includes(s));
        const secret = html.includes('visitor-secret-token') && !path.includes('visitor-secret-token');
        if (others.length || foreignSlug.length || secret || html.includes(token)) {
          if (leaks++ < 3) console.log(`LEAK ${path}: ${[...others, ...foreignSlug, secret && 'sso token'].filter(Boolean).slice(0, 3)}`);
        }
      }),
    ),
  );
}
console.log(`${base}: ${paths.length} addresses, ${slugs.length} shares, ${n} requests at once in rounds of ${paths.length * 3}: ${differ} differ from the first answer, ${leaks} with something of another request`);
console.log('statuses', JSON.stringify(Object.entries(Object.groupBy([...alone.values()], r => r.status)).map(([s, l]) => `${s}: ${l.length}`)));
