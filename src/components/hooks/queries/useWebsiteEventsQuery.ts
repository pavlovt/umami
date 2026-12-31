import { MAX_PAGING_RESULTS } from '@/lib/constants';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

const EVENT_TYPES = {
  views: 1,
  events: 2,
};

export function useWebsiteEventsQuery(
  websiteId: string,
  params?: Record<string, any>,
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const filters = useFilterParameters();

  return usePagedResource(
    `/websites/${websiteId}/events`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      ...filters,
      eventType: EVENT_TYPES[params.view],
      maxResults: MAX_PAGING_RESULTS,
    },
    { enabled: !!websiteId, tags: ['websites:events'], ...options },
  );
}
