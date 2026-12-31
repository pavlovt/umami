import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { BreakdownData, BreakdownParameters } from '@/queries/sql/breakdown/getBreakdown';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';

export function useBreakdownQuery(
  params: AnalyticsParameters & Partial<Omit<BreakdownParameters, 'startDate' | 'endDate'>>,
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<BreakdownData[]>('breakdown', params, options);
}
