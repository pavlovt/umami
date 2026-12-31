import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { PerformanceResult } from '@/queries/sql/performance/getPerformance';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';

export function usePerformanceStatsQuery(params: AnalyticsParameters, options?: ResourceOptions) {
  return useAnalyticsQuery<PerformanceResult['summary']>('performance/stats', params, options);
}
