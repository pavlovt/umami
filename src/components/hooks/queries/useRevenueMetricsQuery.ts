import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export type RevenueMetricType = 'country' | 'region' | 'referrer' | 'channel';

export type RevenueMetricsData = {
  name: string;
  value: number;
  country?: string;
}[];

export function useRevenueMetricsQuery(
  websiteId: string,
  params: { type: RevenueMetricType; currency: string },
  options?: ResourceOptions,
) {
  const { startAt, endAt } = useDateParameters();
  const filters = useFilterParameters({ includePagination: false });

  return useResource<RevenueMetricsData>(
    `/websites/${websiteId}/revenue/metrics`,
    { startAt, endAt, ...filters, ...params },
    {
      enabled: !!(websiteId && params.currency && params.type),
      keepPrevious: true,
      tags: ['websites:revenue:metrics'],
      ...options,
    },
  );
}
