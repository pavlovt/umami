import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export type WebsiteMetricsData = {
  x: string;
  y: number;
}[];

export function useWebsiteMetricsQuery(
  websiteId: string,
  params: { type: string; limit?: number; search?: string },
  options?: ResourceOptions,
) {
  const { startAt, endAt } = useDateParameters();
  const filters = useFilterParameters();

  return useResource<WebsiteMetricsData>(
    `/websites/${websiteId}/metrics`,
    { startAt, endAt, ...filters, ...params },
    { enabled: !!websiteId, keepPrevious: true, ...options },
  );
}
