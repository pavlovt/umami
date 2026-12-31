import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';
export type UTMMetricsData = { utm: string; views: number }[];
export function useUTMMetricsQuery(
  params: AnalyticsParameters & { type: string },
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<UTMMetricsData>('utm/metrics', params, options);
}
