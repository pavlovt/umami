import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { RetentionParameters, RetentionResult } from '@/queries/sql/retention/getRetention';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';

export function useRetentionQuery(
  params: AnalyticsParameters & Partial<Omit<RetentionParameters, 'startDate' | 'endDate'>>,
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<RetentionResult[]>('retention', params, options);
}
