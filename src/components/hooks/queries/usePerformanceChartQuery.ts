import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { PerformanceResult } from '@/queries/sql/performance/getPerformance';
import { type ResourceOptions, useResource } from '../useResource';
import { useAnalyticsParameters } from './useAnalyticsQuery';

export function usePerformanceChartQuery(
  params: AnalyticsParameters & { metric: string },
  options?: ResourceOptions,
) {
  const query = useAnalyticsParameters(params);

  // Keep the last metric's data on screen while a newly selected metric loads.
  return useResource<Pick<PerformanceResult, 'chart'>>(
    `/websites/${params.websiteId}/performance/chart`,
    query,
    {
      enabled: !!params.websiteId,
      keepPrevious: true,
      placeholder: true,
      tags: ['websites:performance'],
      ...options,
    },
  );
}
