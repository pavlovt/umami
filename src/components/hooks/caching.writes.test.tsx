import { act } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import * as h from '@/components/hooks';
import { useEventStatsQuery } from '@/components/hooks/queries/useEventStatsQuery';
import { drop, touch, useDeleteAction, useUpdateAction } from '@/test/caching';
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

// What a write refreshes. As `caching.reads.test.tsx`: each test passes on the old app.

beforeEach(start);
afterEach(stop);

const change = async (write: () => unknown) => {
  await act(async () => {
    await write();
  });
  await settle();
};

function Form({ write }: { write: any }) {
  const update = useUpdateAction('/websites/w');
  const remove = useDeleteAction('/websites/w');
  useEffect(() => {
    Object.assign(write, { update, remove });
  });
  return null;
}

test('W1 a write refreshes nothing by itself, also what is at its path', async () => {
  const write: any = {};
  const a = probe(() => h.useWebsiteQuery('w'));
  await open([<a.Probe key="a" />, <Form key="f" write={write} />]);
  await change(() => write.update.mutateAsync({ name: 'x' }));
  await change(() => write.remove.mutateAsync(null));

  expect(requests('POST')).toEqual(['/websites/w']);
  expect(requests('DELETE')).toEqual(['/websites/w']);
  expect(requests()).toEqual(['/websites/w']);
});

test('W2 a write that fails refreshes nothing', async () => {
  const write: any = {};
  const a = probe(() => h.useWebsiteQuery('w'));
  await open([<a.Probe key="a" />, <Form key="f" write={write} />]);
  server.fail = true;
  await change(() =>
    write.update.mutateAsync({}, { onSuccess: () => touch('website:w') }).catch(() => {}),
  );

  expect(requests()).toHaveLength(1);
  expect(a.last.n).toBe(1);
});

// No write of the app showed its change before the server had answered.
test('W3 nothing is changed on the screen before the answer of the write (no optimistic update)', async () => {
  const write: any = {};
  const a = probe(() => h.useWebsiteQuery('w'));
  await open([<a.Probe key="a" />, <Form key="f" write={write} />]);
  server.hold = true;
  const done = write.update.mutateAsync({ n: 9 }, { onSuccess: () => touch('website:w') });
  await settle();
  expect(a.last.n).toBe(1);
  expect(requests()).toHaveLength(1);

  server.hold = false;
  await change(async () => {
    server.calls[1].answer({});
    await done;
  });
  expect(requests()).toHaveLength(2);
  expect(a.last.n).toBe(2);
});

test('W4 a change is asked for once by all who show it', async () => {
  const all = [0, 1, 2].map(() => probe(() => h.useWebsiteQuery('w')));
  await open(all.map(({ Probe }, i) => <Probe key={String(i)} />));
  await change(() => touch('website:w'));

  expect(requests()).toHaveLength(2);
  expect(all.map(a => a.last.n)).toEqual([2, 2, 2]);
});

test('W5 a change while no page shows it: asked for when a page comes back, within the 60 s too', async () => {
  const a = probe(() => h.useWebsitesQuery());
  const app = await open(<a.Probe />);
  await app.show(null);
  await change(() => touch('websites'));
  expect(requests()).toHaveLength(1);

  await app.show(<a.Probe />);
  expect(requests()).toHaveLength(2);
  expect(a.last.n).toBe(2);
});

test('W6 a change while the answer is under way: it is asked for again and the new one is shown', async () => {
  server.hold = true;
  const a = probe(() => h.useWebsiteQuery('w'));
  await open(<a.Probe />);
  await change(() => touch('website:w'));
  expect(requests()).toHaveLength(2);

  server.calls[1].answer({ n: 'new' });
  await settle();
  server.calls[0].answer({ n: 'old' });
  await settle();
  expect(a.last.n).toBe('new');
});

test('W7 after a change a list shows its loader and not the rows of before', async () => {
  const a = probe(() => h.useWebsitesQuery());
  await open(<a.Probe />);
  server.hold = true;
  await change(() => touch('websites'));

  expect(a.last).toMatchObject({ n: undefined, loading: true });
});

test('W8 after a change a hook with keepPrevious shows what it had until the answer comes', async () => {
  const a = probe(() => h.useWebsiteQuery('w'));
  await open(<a.Probe />);
  server.hold = true;
  await change(() => touch('website:w'));

  expect(a.last).toMatchObject({ n: 1, loading: false, fetching: true });
});

test('W9 a drop without touch keeps the answer on the screen until the new one comes', async () => {
  const a = probe(() => h.useWebsiteStatsQuery({ websiteId: 'w' }));
  await open(<a.Probe />);
  server.hold = true;
  act(() => {
    void drop.websiteStats();
  });
  await settle();
  expect(requests()).toHaveLength(2);
  expect(a.last).toMatchObject({ n: 1, loading: false, fetching: true });
  server.calls[1].answer();
  await settle();
  expect(a.last.n).toBe(2);
});

test('W10 the drops without touch ask again for what they name, and for no other', async () => {
  const hooks = {
    twoFactorStatus: probe(() => h.useTwoFactorStatusQuery(true)),
    userTwoFactor: probe(() => h.useTwoFactorUserStatusQuery('u')),
    user: probe(() => h.useUserQuery('u')),
    team: probe(() => h.useTeamQuery('t')),
    websiteStats: probe(() => h.useWebsiteStatsQuery({ websiteId: 'w' })),
    otherUser: probe(() => h.useUserQuery('u2')),
    otherTeam: probe(() => h.useTeamQuery('t2')),
  };
  await open(Object.entries(hooks).map(([key, { Probe }]) => <Probe key={key} />));
  const urls: Record<string, string> = {
    twoFactorStatus: '/2fa/status',
    userTwoFactor: '/admin/users/u/2fa',
    user: '/users/u',
    team: '/teams/t',
    websiteStats: '/websites/w/stats',
  };
  for (const [key, url] of Object.entries(urls)) {
    forget();
    await change(() => (drop as any)[key](key === 'team' ? 't' : 'u'));
    expect(requests().map(r => r.split('?')[0])).toEqual([url]);
  }
});

test('W11 an old answer that was dropped is asked for again within the 60 s, and once', async () => {
  const a = probe(() => h.useTwoFactorStatusQuery(true));
  const app = await open(<a.Probe />);
  await app.show(null);
  await change(() => drop.twoFactorStatus());
  await app.show(<a.Probe />);
  await app.show(null);
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(2);
});

// Every data hook that a `touch` reaches, and every one that none does: for how long it is fresh, and
// which key makes it ask again. The keys and the times are those of the hooks of master.
const from = new Date('2026-02-01T00:00:00Z');
const to = new Date('2026-02-28T00:00:00Z');
const x = h as any;
const MIN = 60_000;
const hooks: [string, () => any, string | null, number?][] = [
  ['useApiKeysQuery', () => x.useApiKeysQuery(), 'api-keys'],
  ['useBoardQuery', () => x.useBoardQuery('i'), 'board:i'],
  ['useBoardSharesQuery', () => x.useBoardSharesQuery({ boardId: 'i' }), 'shares'],
  ['useBoardsQuery', () => x.useBoardsQuery({}), 'boards'],
  ['useDashboardQuery', () => x.useDashboardQuery(), 'dashboard'],
  ['useLinkQuery', () => x.useLinkQuery('i'), 'link:i'],
  ['useLinkSharesQuery', () => x.useLinkSharesQuery({ linkId: 'i' }), 'shares'],
  ['useLinksQuery', () => x.useLinksQuery({}), 'links'],
  ['usePixelQuery', () => x.usePixelQuery('i'), 'pixel:i'],
  ['usePixelSharesQuery', () => x.usePixelSharesQuery({ pixelId: 'i' }), 'shares'],
  ['usePixelsQuery', () => x.usePixelsQuery({}), 'pixels'],
  ['useReplaySavedQuery', () => x.useReplaySavedQuery('w', 'i'), 'replays'],
  ['useReplaysQuery', () => x.useReplaysQuery('w'), 'replays'],
  ['useSavedReplaysQuery', () => x.useSavedReplaysQuery('w'), 'replays'],
  ['useRevenueSessionsQuery', () => x.useRevenueSessionsQuery('w', 'USD'), 'revenue-sessions'],
  ['useFunnelsQuery', () => x.useFunnelsQuery({ websiteId: 'w' }), 'websites:funnels'],
  ['useGoalsQuery', () => x.useGoalsQuery({ websiteId: 'w' }), 'websites:goals'],
  ['useFunnelDefinitionQuery', () => x.useFunnelDefinitionQuery('w', 'i'), 'websites:funnels'],
  ['useGoalDefinitionQuery', () => x.useGoalDefinitionQuery('w', 'i'), 'websites:goals'],
  ['useTeamMembersQuery', () => x.useTeamMembersQuery('i'), 'teams:members'],
  ['useTeamQuery', () => x.useTeamQuery('i'), 'teams:i'],
  ['useTeamsQuery', () => x.useTeamsQuery(), 'teams'],
  ['useTeamWebsitesQuery', () => x.useTeamWebsitesQuery('i'), 'websites'],
  ['useUserQuery', () => x.useUserQuery('i'), 'user:i'],
  ['useUserTeamsQuery', () => x.useUserTeamsQuery('i'), 'teams'],
  ['useUserWebsitesQuery', () => x.useUserWebsitesQuery({ userId: 'i' }), 'websites'],
  ['useUsersQuery', () => x.useUsersQuery(), 'users'],
  ['useWebsitesQuery', () => x.useWebsitesQuery(), 'websites'],
  ['useWebsiteAnnotationsQuery', () => x.useWebsiteAnnotationsQuery('w'), 'annotations'],
  ['useWebsiteCohortQuery', () => x.useWebsiteCohortQuery('w', 'i'), 'cohorts'],
  ['useWebsiteCohortsQuery', () => x.useWebsiteCohortsQuery('w'), 'cohorts'],
  ['useWebsiteSegmentQuery', () => x.useWebsiteSegmentQuery('w', 'i'), 'segments'],
  ['useWebsiteSegmentsQuery', () => x.useWebsiteSegmentsQuery('w'), 'segments'],
  ['useWebsiteQuery', () => x.useWebsiteQuery('i'), 'website:i'],
  ['useWebsiteSessionsQuery', () => x.useWebsiteSessionsQuery('w'), 'sessions'],
  ['useWeeklyTrafficQuery', () => x.useWeeklyTrafficQuery('w'), 'sessions'],
  ['useWebsiteSharesQuery', () => x.useWebsiteSharesQuery({ websiteId: 'w' }), 'shares'],
  ['useActiveUsersQuery', () => x.useActiveUsersQuery('w'), null],
  ['useEventDataPivotQuery', () => x.useEventDataPivotQuery('w', 'e'), null],
  ['useEventDataPropertiesQuery', () => x.useEventDataPropertiesQuery('w'), null],
  ['useEventDataQuery', () => x.useEventDataQuery('w', 'e'), null],
  ['useEventStatsQuery', () => useEventStatsQuery({ websiteId: 'w' }), null],
  ['usePropertyFieldsQuery', () => x.usePropertyFieldsQuery('event', 'w', 'e'), null],
  ['usePropertySeriesQuery', () => x.usePropertySeriesQuery('event', 'w', 'p', [], 'e'), null],
  ['usePropertyValuesQuery', () => x.usePropertyValuesQuery('event', 'w', 'p', 1, [], 'e'), null],
  ['useReplayQuery', () => x.useReplayQuery('w', 'i'), null],
  ['useRevenueChartQuery', () => x.useRevenueChartQuery('w', 'USD'), null],
  [
    'useRevenueMetricsQuery',
    () => x.useRevenueMetricsQuery('w', { type: 'country', currency: 'USD' }),
    null,
  ],
  ['useRevenueStatsQuery', () => x.useRevenueStatsQuery({ websiteId: 'w', currency: 'USD' }), null],
  ['useSessionActivityQuery', () => x.useSessionActivityQuery('w', 'i', from, to), null],
  ['useSessionDataPivotQuery', () => x.useSessionDataPivotQuery('w', 'p'), null],
  ['useSessionDataPropertiesQuery', () => x.useSessionDataPropertiesQuery('w'), null],
  ['useSessionDataQuery', () => x.useSessionDataQuery('w', 'i'), null],
  ['useSessionDataValuesQuery', () => x.useSessionDataValuesQuery('w', 'p'), null],
  ['useSessionReplaysQuery', () => x.useSessionReplaysQuery('w', 'i'), null],
  ['useShareTokenQuery', () => x.useShareTokenQuery('slug'), null],
  ['useWebsiteEventsQuery', () => x.useWebsiteEventsQuery('w', { view: 'all' }), null],
  ['useWebsiteEventsSeriesQuery', () => x.useWebsiteEventsSeriesQuery('w'), null],
  [
    'useWebsiteExpandedMetricsQuery',
    () => x.useWebsiteExpandedMetricsQuery('w', { type: 'path' }),
    null,
  ],
  ['useWebsiteMetricsQuery', () => x.useWebsiteMetricsQuery('w', { type: 'path' }), null],
  ['useWebsitePageviewsQuery', () => x.useWebsitePageviewsQuery({ websiteId: 'w' }), null],
  ['useWebsiteSessionQuery', () => x.useWebsiteSessionQuery('w', 'i'), null],
  ['useWebsiteSessionStatsQuery', () => x.useWebsiteSessionStatsQuery('w'), null],
  ['useWebsiteStatsQuery', () => x.useWebsiteStatsQuery({ websiteId: 'w' }), null],
  [
    'useWebsiteValuesQuery',
    () => x.useWebsiteValuesQuery({ websiteId: 'w', type: 'path', startDate: from, endDate: to }),
    null,
  ],
  ['useTwoFactorStatusQuery', () => x.useTwoFactorStatusQuery(true), null],
  ['useTwoFactorUserStatusQuery', () => x.useTwoFactorUserStatusQuery('i'), null],
  ['useWebsiteListChartsQuery', () => x.useWebsiteListChartsQuery(['i']), null, 5 * MIN],
  ['useLinkListChartsQuery', () => x.useLinkListChartsQuery(['i']), null, 5 * MIN],
  ['usePixelListChartsQuery', () => x.usePixelListChartsQuery(['i']), null, 5 * MIN],
  [
    'useSearchConsoleQuery',
    () =>
      x.useSearchConsoleQuery({ websiteId: 'w', startDate: from, endDate: to, dimension: 'query' }),
    null,
    5 * MIN,
  ],
  [
    'useGoogleAdsQuery',
    () =>
      x.useGoogleAdsQuery({ websiteId: 'w', startDate: from, endDate: to, dimension: 'campaign' }),
    null,
    5 * MIN,
  ],
  ['useAdsConnectionsQuery', () => x.useAdsConnectionsQuery('w'), null, 5 * MIN],
];
const keys = [...new Set(hooks.map(([, , key]) => key).filter(Boolean))] as string[];

test.each(hooks)(
  'W12 %s: one request, fresh for its time, asked again by its key and by no other',
  async (_, hook, key, fresh = MIN) => {
    // The URL gives the range of dates, or it would move with the clock.
    const route = `/?date=range:${+from}:${+to}`;
    const a = probe(hook);
    const app = await open(<a.Probe />, { route });
    const [url] = requests();
    expect(url).toBeTruthy();
    expect(requests()).toEqual([url]);
    expect(a.last).toMatchObject({ loading: false, error: undefined });

    await change(() => {
      for (const other of keys) {
        if (other !== key) {
          touch(other);
        }
      }
    });
    await go(fresh - 2000);
    await app.show(null);
    await app.show(<a.Probe />);
    expect(requests()).toEqual([url]);

    await go(3000);
    await app.show(null);
    await app.show(<a.Probe />);
    expect(requests()).toEqual([url, url]);

    if (key) {
      await change(() => touch(key));
      expect(requests()).toEqual([url, url, url]);
    }
  },
);

// Review of the caching fixes, 1: what the helper keeps of the screen has to hear of a drop too.
test('W13 a drop without touch while no page shows it: a page that comes then shows the answer and says that it asks', async () => {
  const a = probe(() => h.useTeamQuery('t'));
  const app = await open(<a.Probe />);
  await app.show(null);
  await go(1000);
  await change(() => drop.team('t'));
  server.hold = true;
  a.forget();
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(2);
  expect(a.seen.map(s => [s.n, s.fetching, s.loading])).toEqual(a.seen.map(() => [1, true, false]));
});

test('W14 a change, and a page that comes in the same moment: nothing of before, and its loader', async () => {
  const a = probe(() => h.useTeamQuery('t'));
  const app = await open(<a.Probe />);
  await app.show(null);
  server.hold = true;
  a.forget();
  touch('teams:t');
  await app.show(<a.Probe />);

  expect(requests()).toHaveLength(2);
  expect(a.seen.map(s => [s.n, s.loading])).toEqual(a.seen.map(() => [undefined, true]));
});

// Review 3: the tags of a hook are a new list at each render.
test('W15 a change while a page shows it, and the page is left before the answer: opened again, nothing of before', async () => {
  const a = probe(() => h.useWebsiteQuery('w'));
  const app = await open(<a.Probe />);
  server.hold = true;
  await change(() => touch('website:w'));
  await app.show(null);
  a.forget();
  await app.show(<a.Probe />);

  expect(a.seen.map(s => [s.n, s.loading])).toEqual(a.seen.map(() => [undefined, true]));
});
