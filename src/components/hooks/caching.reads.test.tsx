import { afterEach, beforeEach, expect, test } from 'vitest';
import {
  useApiKeysQuery,
  useTeamWebsitesQuery,
  useUserWebsitesQuery,
  useWebsiteListChartsQuery,
  useWebsiteQuery,
  useWebsiteSessionQuery,
} from '@/components/hooks';
import { setShareData } from '@/test/caching';
import {
  forget,
  go,
  open,
  probe,
  requests,
  server,
  settle,
  start,
  stop,
} from '@/test/caching-harness';

// When a page asks and when it shows what it has. Each test says what the old app did (TanStack Query,
// `staleTime` 60 s, `gcTime` 5 min) and passes there: `node migration/caching/old.mjs <clone>`.

beforeEach(start);
afterEach(stop);

const session = (id: string) => probe(() => useWebsiteSessionQuery('w', id));

test('R1 components that show the same thing at once send one request', async () => {
  const [a, b, c] = [session('1'), session('1'), session('1')];
  await open([<a.Probe key="a" />, <b.Probe key="b" />, <c.Probe key="c" />]);

  expect(requests()).toEqual(['/websites/w/sessions/1']);
  expect([a.last.n, b.last.n, c.last.n]).toEqual([1, 1, 1]);
});

test('R2 a component that comes while the request is under way joins it', async () => {
  server.hold = true;
  const [a, b] = [session('1'), session('1')];
  const app = await open(<a.Probe key="a" />);
  await app.show([<a.Probe key="a" />, <b.Probe key="b" />]);
  expect(requests()).toHaveLength(1);

  server.calls[0].answer();
  await settle();
  expect([a.last.n, b.last.n]).toEqual([1, 1]);
  expect(requests()).toHaveLength(1);
});

test('R3 back on a page within 60 s sends no request and shows the answer', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  await go(58_000);
  forget();
  await app.show(<a.Probe />);

  expect(requests()).toEqual([]);
  expect(a.last).toMatchObject({ n: 1, loading: false, fetching: false });
});

// Port: a loader is rendered first (`- 1`). A `resource` begins empty in each component and reads the
// cache of torioki after its first render, also when the answer there is fresh.
test('R3b back on a page within 60 s: the answer is there in the first render, no loader before it', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  a.forget();
  await app.show(<a.Probe />);

  expect(a.shown).toBe('1');
});

test('R4 back on a page after 60 s: one request, and the new answer is shown', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  await go(61_000);
  forget();
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(1);
  expect(a.last).toMatchObject({ n: 2, loading: false, fetching: false });
});

// Port: a loader until the new answer is there. A `resource` is given nothing for an answer that is
// older than its `staleTime`, though torioki still has it.
test('R4b back on a page after 60 s: the old answer is on the screen while the new one is under way', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  await go(61_000);
  server.hold = true;
  await app.show(<a.Probe />);

  expect(a.last).toMatchObject({ n: 1, loading: false, fetching: true });
});

test('R5 a page that stays open does not ask again by itself', async () => {
  const a = session('1');
  await open(<a.Probe />);
  await go(10 * 60_000);

  expect(requests()).toHaveLength(1);
  expect(a.last.n).toBe(1);
});

test('R6 other values are another answer, and the first one is still there on the way back', async () => {
  let id = '1';
  const a = probe(() => useWebsiteSessionQuery('w', id));
  const app = await open(<a.Probe key="a" />);
  id = '2';
  await app.show(<a.Probe key="a" />);
  expect(a.shown).toBe('- 1 - 2');
  id = '1';
  await app.show(<a.Probe key="a" />);

  expect(requests()).toEqual(['/websites/w/sessions/1', '/websites/w/sessions/2']);
  expect(a.last.n).toBe(1);
});

// Port: a loader is rendered between the two, as in R3b.
test('R6b a filter that is changed back: its answer is there at once, no loader before it', async () => {
  let id = '1';
  const a = probe(() => useWebsiteSessionQuery('w', id));
  const app = await open(<a.Probe key="a" />);
  id = '2';
  await app.show(<a.Probe key="a" />);
  a.forget();
  id = '1';
  await app.show(<a.Probe key="a" />);

  expect(a.shown.replace(/^2 /, '')).toBe('1');
});

// Port: 2 requests. A query of torioki aborts its request when the last component that reads it goes,
// and nothing turns that off (finding U-32).
test.fails('R7 a page that is left before its answer came: the answer is kept, the way back sends nothing', async () => {
  server.hold = true;
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  server.calls[0].answer();
  await settle();
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(1);
  expect(a.last.n).toBe(1);
});

// Port: 3 requests. The first one is aborted by the change, as in R7.
test.fails('R8 a filter that is changed and changed back before the answer: each address is asked once', async () => {
  server.hold = true;
  let id = '1';
  const a = probe(() => useWebsiteSessionQuery('w', id));
  const app = await open(<a.Probe key="a" />);
  id = '2';
  await app.show(<a.Probe key="a" />);
  id = '1';
  await app.show(<a.Probe key="a" />);

  expect(requests()).toEqual(['/websites/w/sessions/1', '/websites/w/sessions/2']);
});

test('R9 a failure is asked once, and again by the next page that needs it', async () => {
  server.fail = true;
  const a = session('1');
  const app = await open(<a.Probe />);
  await go(30_000);
  expect(requests()).toHaveLength(1);
  expect(a.last.error).toBe('Broken');

  server.fail = false;
  await app.show(null);
  await app.show(<a.Probe />);
  expect(requests()).toHaveLength(2);
  expect(a.last).toMatchObject({ n: 2, error: undefined });
});

// Port: the error with no data, as the old answer is not given to a new component (R4b).
test('R10 a refresh that fails leaves the answer on the screen, with the error', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  await go(61_000);
  server.fail = true;
  await app.show(<a.Probe />);

  expect(a.last).toMatchObject({ n: 1, error: 'Broken', loading: false });
});

// Port: nothing is shown. `when` is false, so a `resource` never looks in the cache.
test('R11 a hook that is not enabled shows what is kept, and asks for nothing', async () => {
  const a = probe(() => useWebsiteQuery('w'));
  const b = probe(() => useWebsiteQuery('w', { enabled: false }));
  await open([<a.Probe key="a" />]).then(app => app.show([<b.Probe key="b" />]));

  expect(requests()).toHaveLength(1);
  expect(b.last).toMatchObject({ n: 1, loading: false });
});

test('R12 an answer is not kept for longer than 5 minutes after the page was left', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  await go(5.5 * 60_000);
  a.forget();
  await app.show(<a.Probe />);

  expect(a.shown).toBe('- 2');
});

// Port: a loader, as in R4b: of the 5 minutes only the 60 s of `staleTime` can be seen.
test('R12b an answer is kept for 5 minutes after the page was left: after 4.5 it is shown at once', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  await go(4.5 * 60_000);
  server.hold = true;
  await app.show(<a.Probe />);

  expect(a.last.n).toBe(1);
});

// Port: a loader, as in R4b.
test('R13 a page that was open for 6 minutes and is left for a moment shows its answer at once', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await go(6 * 60_000);
  await app.show(null);
  a.forget();
  forget();
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(1);
  expect(a.shown).toBe('1 2');
});

test('R14 a component that comes after 6 minutes asks once, and the one beside it gets the answer', async () => {
  const [a, b] = [session('1'), session('1')];
  const app = await open(<a.Probe key="a" />);
  await go(6 * 60_000);
  await app.show([<a.Probe key="a" />, <b.Probe key="b" />]);

  expect(requests()).toHaveLength(2);
  expect([a.last.n, b.last.n]).toEqual([2, 2]);
});

// Port: a loader in the new component, beside the answer in the other one, as in R4b.
test('R14b a component that comes after 6 minutes shows what the one beside it shows, while it asks', async () => {
  const [a, b] = [session('1'), session('1')];
  const app = await open(<a.Probe key="a" />);
  await go(6 * 60_000);
  server.hold = true;
  await app.show([<a.Probe key="a" />, <b.Probe key="b" />]);

  expect(b.last.n).toBe(1);
});

// Port: another object each time: torioki has no `structuralSharing`.
test('R15 a refresh with an equal answer gives the same object, so nothing that depends on it runs again', async () => {
  server.data = { list: [{ id: 1 }] };
  const a = session('1');
  const app = await open(<a.Probe />);
  const before = a.last.data;
  await app.show(null);
  await go(61_000);
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(2);
  expect(a.last.data).toBe(before);
});

test('R16 keepPrevious: the website before stays on the screen until the next one is there', async () => {
  let id = '1';
  const a = probe(() => useWebsiteQuery(id));
  const app = await open(<a.Probe key="a" />);
  id = '2';
  await app.show(<a.Probe key="a" />);

  expect(a.shown).toBe('- 1 2');
});

// Review of the caching fixes, 2: the answer of the address before is a placeholder, not the answer.
test('R16b keepPrevious: when the next website fails, nothing of the one before stays beside the error', async () => {
  let id = '1';
  const a = probe(() => useWebsiteQuery(id));
  const app = await open(<a.Probe key="a" />);
  server.fail = true;
  id = '2';
  await app.show(<a.Probe key="a" />);

  expect(a.last).toMatchObject({ n: undefined, error: 'Broken', loading: false, fetching: false });
});

// Expected to fail since re-runes 0.20.1, finding U-35: the query that went over to website 2 is rendered
// again when the other component comes, and sends its request a second time (3 requests, not 2).
test.fails('R16c keepPrevious: another component that asks for the next website shows nothing of the one before', async () => {
  let id = '1';
  const a = probe(() => useWebsiteQuery(id));
  const b = probe(() => useWebsiteQuery('2'));
  const app = await open(<a.Probe key="a" />);
  server.hold = true;
  id = '2';
  await app.show(<a.Probe key="a" />);
  await app.show([<a.Probe key="a" />, <b.Probe key="b" />]);

  expect(a.last.n).toBe(1);
  expect(b.seen.map(s => [s.n, s.loading])).toEqual(b.seen.map(() => [undefined, true]));
  expect(requests()).toHaveLength(2);
});

test('R17 a list in pages: each page is asked once, page 1 is there on the way back', async () => {
  const a = probe(() => useUserWebsitesQuery({ userId: 'u' }));
  await open(<a.Probe />, { route: '/websites?page=1' }).then(app => app.close());
  await open(<a.Probe />, { route: '/websites?page=2' }).then(app => app.close());
  await open(<a.Probe />, { route: '/websites?page=1' });

  expect(requests()).toEqual(['/users/u/websites?page=1', '/users/u/websites?page=2']);
});

test('R18 the charts of a list are fresh for 5 minutes', async () => {
  const a = probe(() => useWebsiteListChartsQuery(['b', 'a']));
  const app = await open(<a.Probe />);
  await go(4.9 * 60_000);
  await app.show(null);
  await app.show(<a.Probe />);
  expect(requests()).toHaveLength(1);

  await go(0.2 * 60_000);
  await app.show(null);
  await app.show(<a.Probe />);
  expect(requests()).toHaveLength(2);
});

// Port: one request for both, as the address is the key. Fewer requests, nothing is lost.
test.fails('R19 two hooks that read one address with two keys: one request each', async () => {
  const a = probe(() => useTeamWebsitesQuery('t'));
  const b = probe(() => useUserWebsitesQuery({ teamId: 't' }));
  await open([<a.Probe key="a" />, <b.Probe key="b" />]);

  expect(requests()).toEqual(['/teams/t/websites', '/teams/t/websites']);
});

// Port: 2 requests, as the header of the share is part of the key (`vary`). The old app gave the
// answer of the user to the page of the share; the port is right here.
test.fails('R20 a page of a share within 60 s of the same page of the user: the answer that is kept', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  await app.show(null);
  setShareData({ shareId: 's' }, { token: 'x' });
  await app.show(<a.Probe />);
  setShareData(null, null);

  expect(requests()).toHaveLength(1);
});

// The page of a share gets its token while it shows answers already: that of the share itself.
test('R20b an answer that is on the screen when the token of a share comes stays there', async () => {
  const a = session('1');
  const app = await open(<a.Probe />);
  setShareData({ shareId: 's' }, { token: 'x' });
  await app.show(<a.Probe />);
  const shown = a.last;
  setShareData(null, null);

  expect(shown.n).toBeDefined();
  expect(shown.loading).toBe(false);
});

test('R21 many addresses at once are all kept', async () => {
  const all = Array.from({ length: 300 }, (_, i) => session(String(i)));
  const pages = all.map(({ Probe }, i) => <Probe key={String(i)} />);
  const app = await open(pages);
  await app.show(null);
  await app.show(pages);

  expect(requests()).toHaveLength(300);
});

test('R22 an empty list is kept as any other', async () => {
  server.data = [];
  const a = probe(() => useApiKeysQuery());
  const app = await open(<a.Probe />);
  await app.show(null);
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(1);
  expect(a.last.data).toEqual([]);
});

// Port: 2 requests. torioki does not keep an answer above its `maxBodySize` of 2,000,000 characters, and
// `src/lib/api.rune.ts` does not set another.
test('R23 a long answer (over 2 million characters, as a replay can be) is kept as any other', async () => {
  server.data = { n: 1, events: 'x'.repeat(2_100_000) };
  const a = session('1');
  const app = await open(<a.Probe />);
  expect(a.last).toMatchObject({ n: 1, error: undefined });
  await app.show(null);
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(1);
});
