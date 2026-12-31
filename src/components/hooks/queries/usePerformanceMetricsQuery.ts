import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { PerformanceMetricsData } from '@/queries/sql/performance/getPerformanceMetrics';
import { type ResourceOptions, useResource } from '../useResource';
import { useAnalyticsParameters } from './useAnalyticsQuery';

export function usePerformanceMetricsQuery(
  params: AnalyticsParameters & { metric: string } & {
    type: 'path' | 'title' | 'device' | 'browser';
  },
  options?: ResourceOptions,
) {
  const query = useAnalyticsParameters(params);

  // Keep the last metric's data on screen while a newly selected metric loads.
  return useResource<PerformanceMetricsData[]>(
    `/websites/${params.websiteId}/performance/metrics`,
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
