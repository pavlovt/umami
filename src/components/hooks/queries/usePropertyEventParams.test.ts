import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const fetchMock = vi.fn(async (_request: Request) => Response.json([]));

vi.mock('../useDateParameters', () => ({
  useDateParameters: () => ({
    startAt: '100',
    endAt: 200,
    unit: 'day',
    timezone: 'UTC',
  }),
}));

vi.mock('../useFilterParameters', () => ({
  useFilterParameters: () => ({
    event: 'eq.signup',
    country: 'US',
  }),
}));

import { DATA_TYPE, OPERATORS } from '@/lib/constants';
import { usePropertyFieldsQuery } from './usePropertyFieldsQuery';
import { usePropertyValuesQuery } from './usePropertyValuesQuery';

describe('event property query params', () => {
  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function requested() {
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const url = new URL(fetchMock.mock.lastCall?.[0].url as string);

    return [url.pathname.replace('/api', ''), Object.fromEntries(url.searchParams)];
  }

  test('keeps the selected event name when loading property values', async () => {
    renderHook(() =>
      usePropertyValuesQuery(
        'event',
        'website-1',
        'plan',
        DATA_TYPE.string,
        [
          {
            propertyName: 'tier',
            dataType: DATA_TYPE.string,
            operator: OPERATORS.equals,
            value: 'pro',
          },
        ],
        'signup',
      ),
    );

    expect(await requested()).toEqual([
      '/websites/website-1/event-data/values',
      {
        event: 'eq.signup',
        eventName: 'signup',
        country: 'US',
        startAt: '100',
        endAt: '200',
        unit: 'day',
        timezone: 'UTC',
        propertyName: 'plan',
        dataType: String(DATA_TYPE.string),
        pf_tier: `${DATA_TYPE.string}.${OPERATORS.equals}.pro`,
      },
    ]);
  });

  test('keeps the selected event name when loading property fields', async () => {
    renderHook(() => usePropertyFieldsQuery('event', 'website-1', 'signup'));

    expect(await requested()).toEqual([
      '/websites/website-1/event-data/fields',
      {
        event: 'eq.signup',
        eventName: 'signup',
        country: 'US',
        startAt: '100',
        endAt: '200',
        unit: 'day',
        timezone: 'UTC',
      },
    ]);
  });
});
