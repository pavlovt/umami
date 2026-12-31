import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export interface RevenueChartData {
  chart: { x: string; t: string; y: number; count: number }[];
}

export function useRevenueChartQuery(
  websiteId: string,
  currency: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, timezone, unit } = useDateParameters();
  const filters = useFilterParameters({ includePagination: false });

  return useResource<RevenueChartData>(
    `/websites/${websiteId}/revenue/chart`,
    { currency, startAt, endAt, timezone, unit, ...filters },
    {
      enabled: !!(websiteId && currency),
      keepPrevious: true,
      tags: ['websites:revenue:chart'],
      ...options,
    },
  );
}
