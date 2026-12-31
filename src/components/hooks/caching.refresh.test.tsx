import { act } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import {
  useBoardQuery,
  useDashboardQuery,
  useActiveUsersQuery,
  useRealtimeQuery,
  useSubscription,
  useTwoFactorStatusQuery,
  useTwoFactorUserStatusQuery,
  useWebsiteQuery,
  useWebsiteSessionQuery,
} from '@/components/hooks';
import { setUser } from '@/test/caching';
import {
  forget,
  go,
  leaveTab,
  open,
  probe,
  reconnect,
  requests,
  server,
  setHidden,
  settle,
  start,
  stop,
} from '@/test/caching-harness';

// What asks again without a click: the tab, the connection, a timer. As `caching.reads.test.tsx`.

beforeEach(start);
afterEach(stop);

test('F1 back on the tab asks for nothing, also for an old answer', async () => {
  const a = probe(() => useWebsiteQuery('w'));
  await open(<a.Probe />);
  await leaveTab(10_000);
  await leaveTab(120_000);

  expect(requests()).toHaveLength(1);
});

test.each([
  ['the state of 2FA', () => useTwoFactorStatusQuery(true), '/2fa/status'],
  ['the 2FA of a user', () => useTwoFactorUserStatusQuery('u'), '/admin/users/u/2fa'],
])(
  'F2 %s: back on the tab asks once when the answer is old, and not while it is fresh',
  async (_, hook, url) => {
    const a = probe(hook);
    await open(<a.Probe />);
    await leaveTab(10_000);
    expect(requests()).toEqual([url]);

    await leaveTab(61_000);
    expect(requests()).toEqual([url, url]);
    expect(a.last.n).toBe(2);
  },
);

test('F3 the subscription: back on the tab asks again each time, once, also for a fresh answer', async () => {
  setUser({ id: 'u' });
  const a = probe(() => ({ ...useSubscription(), data: undefined }));
  await open(<a.Probe />, { cloud: true });
  expect(requests()).toEqual(['/auth/subscription']);

  await leaveTab(1000);
  expect(requests()).toHaveLength(2);
  await leaveTab(1000);
  expect(requests()).toHaveLength(3);
  setUser(null as any);
});

test('F4 the subscription: a component that comes later does not ask, however old the answer is', async () => {
  setUser({ id: 'u' });
  const [a, b] = [0, 1].map(() => probe(() => ({ ...useSubscription(), data: undefined })));
  const app = await open([<a.Probe key="a" />], { cloud: true });
  await go(4 * 60_000);
  await app.show([<a.Probe key="a" />, <b.Probe key="b" />]);
  expect(requests()).toHaveLength(1);
  setUser(null as any);
});

// Port: it asks again. `refetchOnMount: false` became a `staleTime` of 5 minutes, and an answer that
// is on the screen for longer than that is old.
test('F4b the subscription: also after more than 5 minutes a component that comes later does not ask', async () => {
  setUser({ id: 'u' });
  const [a, b] = [0, 1].map(() => probe(() => ({ ...useSubscription(), data: undefined })));
  const app = await open([<a.Probe key="a" />], { cloud: true });
  await go(6 * 60_000);
  await app.show([<a.Probe key="a" />, <b.Probe key="b" />]);
  const sent = requests().length;
  setUser(null as any);

  expect(sent).toBe(1);
});

test('F5 the connection is back: an old answer is asked for once by all who show it, a fresh one is not', async () => {
  const [a, b] = [0, 1].map(() => probe(() => useWebsiteSessionQuery('w', '1')));
  await open([<a.Probe key="a" />, <b.Probe key="b" />]);
  await reconnect();
  expect(requests()).toHaveLength(1);

  await go(60_000);
  await reconnect();
  expect(requests()).toHaveLength(2);
  expect([a.last.n, b.last.n]).toEqual([2, 2]);
});

// Review D1: `BoardProvider` and `DashboardProvider` copy the answer into what is edited when it is another
// object. An equal answer has to be the same one, or a refresh takes the edits that are not saved.
test('F5b the connection is back: an equal answer of a board or the dashboard is the object it was', async () => {
  server.data = { id: 'b', name: 'Board', parameters: { rows: [{ id: 'r', columns: [] }] } };
  const [a, b] = [probe(() => useBoardQuery('b')), probe(() => useDashboardQuery())];
  await open([<a.Probe key="a" />, <b.Probe key="b" />]);
  const before = [a.last.data, b.last.data];
  await go(61_000);
  await reconnect();

  expect(requests()).toHaveLength(4);
  expect([a.last.fetching, b.last.fetching]).toEqual([false, false]);
  expect(a.last.data).toBe(before[0]);
  expect(b.last.data).toBe(before[1]);
});

test('F6 the connection is back: what is not enabled, or not on a page any more, asks for nothing', async () => {
  const a = probe(() => useWebsiteQuery('w', { enabled: false }));
  const b = probe(() => useWebsiteSessionQuery('w', '1'));
  const app = await open([<a.Probe key="a" />, <b.Probe key="b" />]);
  await app.show([<a.Probe key="a" />]);
  await go(61_000);
  await reconnect();

  expect(requests()).toEqual(['/websites/w/sessions/1']);
});

test('F7 a page that is opened without a connection waits, and asks once when it is back', async () => {
  const a = probe(() => useWebsiteSessionQuery('w', '1'));
  const app = await open(null);
  await act(async () => {
    window.dispatchEvent(new Event('offline'));
  });
  await app.show(<a.Probe />);
  expect(requests()).toEqual([]);

  await act(async () => {
    window.dispatchEvent(new Event('online'));
  });
  await settle();
  expect(requests()).toHaveLength(1);
  expect(a.last.n).toBe(1);
});

test('F8 realtime asks every 10 s, shows each answer without a loader, and stops with the page', async () => {
  const a = probe(() => useRealtimeQuery('w'));
  const app = await open(<a.Probe />);
  await go(35_000);
  expect(requests()).toHaveLength(4);
  expect(a.shown).toBe('- 1 2 3 4');

  await app.show(null);
  await go(60_000);
  expect(requests()).toHaveLength(4);
});

test('F9 several charts of realtime send one request for each tick', async () => {
  const all = [0, 1, 2, 3].map(() => probe(() => useRealtimeQuery('w')));
  await open(all.map(({ Probe }, i) => <Probe key={String(i)} />));
  await go(35_000);

  expect(requests()).toHaveLength(4);
  expect(all.map(a => a.last.n)).toEqual([4, 4, 4, 4]);
});

test('F10 a timer waits while the tab is hidden', async () => {
  const a = probe(() => useActiveUsersQuery('w', { refetchInterval: 60_000 }));
  await open(<a.Probe />);
  setHidden(true);
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
  await go(5 * 60_000);
  expect(requests()).toHaveLength(1);

  setHidden(false);
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
  await go(61_000);
  expect(requests()).toHaveLength(2);
});

test('F11 a timer goes on after a failure, and the last answer stays on the screen', async () => {
  const a = probe(() => useRealtimeQuery('w'));
  await open(<a.Probe />);
  server.fail = true;
  await go(10_000);
  expect(a.last.n).toBe(1);
  server.fail = false;
  forget();
  await go(10_000);
  expect(requests()).toHaveLength(1);
  expect(a.last).toMatchObject({ n: 3, error: undefined });
});
