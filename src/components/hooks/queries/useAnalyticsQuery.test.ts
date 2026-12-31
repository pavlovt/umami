import { renderHook, waitFor } from '@testing-library/react';
import { fromZonedTime } from 'date-fns-tz';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useAnalyticsQuery } from './useAnalyticsQuery';
import { useFunnelQuery } from './useFunnelQuery';
import { usePerformanceStatsQuery } from './usePerformanceStatsQuery';
import { useUTMMetricsQuery } from './useUTMMetricsQuery';

vi.mock('../useDateParameters', () => ({
  useDateParameters: () => ({ startAt: 1000, endAt: 2000, timezone: 'UTC', unit: 'day' }),
}));
vi.mock('../useFilterParameters', () => ({
  useFilterParameters: () => ({ browser1: 'eq.Chrome' }),
}));
vi.mock('../useTimezone', () => ({
  useTimezone: () => ({ toUtc: (date: Date) => fromZonedTime(date, 'Asia/Tokyo') }),
}));

const fetchMock = vi.fn(async (_request: Request) => Response.json({}));

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The path and the query of the request a hook made. Each test has a website of its own. */
async function requested() {
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const url = new URL(fetchMock.mock.lastCall![0].url);

  return [url.pathname.replace('/api', ''), Object.fromEntries(url.searchParams)] as const;
}

const range = {
  startAt: '1000',
  endAt: '2000',
  timezone: 'UTC',
  unit: 'day',
  browser1: 'eq.Chrome',
};

test('saved funnels use ID stats with global dates, timezone, and filters', async () => {
  renderHook(() => useFunnelQuery({ websiteId: 'w1', id: 'saved', steps: [] }));

  expect(await requested()).toEqual(['/websites/w1/funnels/saved/stats', range]);
});

test('UTM widgets fetch only their selected dimension', async () => {
  renderHook(() => useUTMMetricsQuery({ websiteId: 'w2', type: 'utm_source' }));
  const [path, query] = await requested();

  expect(path).toBe('/websites/w2/utm/metrics');
  expect(query.type).toBe('utm_source');
});

test('performance stats do not ask with a selected chart metric', async () => {
  renderHook(() => usePerformanceStatsQuery({ websiteId: 'w3' }));

  expect(await requested()).toEqual(['/websites/w3/performance/stats', range]);
});

test('uses the global date range when a page passes no dates', async () => {
  renderHook(() => useAnalyticsQuery('goals/stats', { websiteId: 'w4' }));

  expect((await requested())[1]).toMatchObject({ startAt: '1000', endAt: '2000' });
});

// Regression test: report pages pass profile-timezone wall-clock dates, which used to be sent
// to the API as if they were already UTC, shifting the window by the browser's offset.
test('converts page dates from profile-timezone wall-clock time to UTC', async () => {
  const startDate = new Date('2026-07-01T00:00:00');
  const endDate = new Date('2026-07-31T23:59:59.999');

  renderHook(() => useAnalyticsQuery('goals/stats', { websiteId: 'w5', startDate, endDate }));

  expect((await requested())[1]).toMatchObject({
    startAt: String(+fromZonedTime(startDate, 'Asia/Tokyo')),
    endAt: String(+fromZonedTime(endDate, 'Asia/Tokyo')),
  });
});
