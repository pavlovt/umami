import { MAX_PAGING_RESULTS } from '@/lib/constants';
import { serializeEventPropertyFilters } from '@/lib/params';
import type { EventPropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useEventDataPivotQuery(
  websiteId: string,
  eventName: string,
  eventFilters: EventPropertyFilter[] = [],
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters();

  return useResource(
    `/websites/${websiteId}/event-data-pivot`,
    {
      eventName,
      startAt,
      endAt,
      unit,
      timezone,
      ...serializeEventPropertyFilters(eventFilters),
      ...params,
      maxResults: MAX_PAGING_RESULTS,
    },
    {
      enabled: !!(websiteId && eventName),
      ...options,
    },
  );
}
