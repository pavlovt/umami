import { keepPreviousData } from '@tanstack/react-query';
import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { ReactQueryOptions } from '@/lib/types';
import type { PerformanceMetricsData } from '@/queries/sql/performance/getPerformanceMetrics';
import { useApi } from '../useApi';
import { useModified } from '../useModified';
import { useAnalyticsParameters } from './useAnalyticsQuery';

export function usePerformanceMetricsQuery(
  params: AnalyticsParameters & { metric: string } & {
    type: 'path' | 'title' | 'device' | 'browser';
  },
  options?: ReactQueryOptions<PerformanceMetricsData[]>,
) {
  // Not on torioki: the page reads `isPlaceholderData`, which `useResource` has no form of yet.
  'use no memo';
  const { get, useQuery } = useApi();
  const query = useAnalyticsParameters(params);
  const { modified } = useModified('websites:performance');

  // Keep the last metric's data on screen while a newly selected metric loads.
  return useQuery<PerformanceMetricsData[]>({
    queryKey: ['websites:performance/metrics', { websiteId: params.websiteId, ...query, modified }],
    queryFn: () => get(`/websites/${params.websiteId}/performance/metrics`, query),
    enabled: !!params.websiteId,
    placeholderData: keepPreviousData,
    ...options,
  });
}
