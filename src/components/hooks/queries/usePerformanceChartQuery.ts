import { keepPreviousData } from '@tanstack/react-query';
import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { ReactQueryOptions } from '@/lib/types';
import type { PerformanceResult } from '@/queries/sql/performance/getPerformance';
import { useApi } from '../useApi';
import { useModified } from '../useModified';
import { useAnalyticsParameters } from './useAnalyticsQuery';

export function usePerformanceChartQuery(
  params: AnalyticsParameters & { metric: string },
  options?: ReactQueryOptions<Pick<PerformanceResult, 'chart'>>,
) {
  // Not on torioki: the page reads `isPlaceholderData`, which `useResource` has no form of yet.
  'use no memo';
  const { get, useQuery } = useApi();
  const query = useAnalyticsParameters(params);
  const { modified } = useModified('websites:performance');

  // Keep the last metric's data on screen while a newly selected metric loads.
  return useQuery<Pick<PerformanceResult, 'chart'>>({
    queryKey: ['websites:performance/chart', { websiteId: params.websiteId, ...query, modified }],
    queryFn: () => get(`/websites/${params.websiteId}/performance/chart`, query),
    enabled: !!params.websiteId,
    placeholderData: keepPreviousData,
    ...options,
  });
}
