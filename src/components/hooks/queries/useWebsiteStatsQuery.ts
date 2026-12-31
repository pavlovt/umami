import { useDateParameters } from '@/components/hooks/useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export interface WebsiteStatsData {
  pageviews: number;
  visitors: number;
  visits: number;
  bounces: number;
  totaltime: number;
  comparison: {
    pageviews: number;
    visitors: number;
    visits: number;
    bounces: number;
    totaltime: number;
  };
}

export function useWebsiteStatsQuery(
  { websiteId, compare }: { websiteId: string; compare?: string },
  options?: ResourceOptions,
) {
  const { startAt, endAt } = useDateParameters();
  const filters = useFilterParameters();

  return useResource<WebsiteStatsData>(
    `/websites/${websiteId}/stats`,
    { compare, startAt, endAt, ...filters },
    { enabled: !!websiteId, tags: ['websites:stats'], ...options },
  );
}
