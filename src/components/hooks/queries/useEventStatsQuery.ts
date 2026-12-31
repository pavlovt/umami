import { useDateParameters } from '@/components/hooks/useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export interface EventStatsData {
  events: number;
  visitors: number;
  visits: number;
  uniqueEvents: number;
  comparison: {
    events: number;
    visitors: number;
    visits: number;
    uniqueEvents: number;
  };
}

type EventStatsApiResponse = {
  data: EventStatsData;
};

export function useEventStatsQuery(
  { websiteId }: { websiteId: string },
  options?: ResourceOptions,
) {
  const { startAt, endAt } = useDateParameters();
  const filters = useFilterParameters({ includePagination: false });

  const result = useResource<EventStatsApiResponse>(
    `/websites/${websiteId}/events/stats`,
    { startAt, endAt, ...filters },
    { enabled: !!websiteId, tags: ['websites:events:stats'], ...options },
  );

  // What `select` of `useQuery` gave.
  return { ...result, data: result.data?.data };
}
