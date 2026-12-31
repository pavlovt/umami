import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export type WebsiteExpandedMetricsData = {
  name: string;
  pageviews: number;
  visitors: number;
  visits: number;
  bounces: number;
  totaltime: number;
}[];

export function useWebsiteExpandedMetricsQuery(
  websiteId: string,
  params: { type: string; limit?: number; search?: string },
  options?: ResourceOptions,
) {
  const { startAt, endAt } = useDateParameters();
  const filters = useFilterParameters();

  return useResource<WebsiteExpandedMetricsData>(
    `/websites/${websiteId}/metrics/expanded`,
    { startAt, endAt, ...filters, ...params },
    { enabled: !!websiteId, keepPrevious: true, ...options },
  );
}
