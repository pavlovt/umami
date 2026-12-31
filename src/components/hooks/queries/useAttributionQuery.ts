import type { AnalyticsParameters } from '@/lib/analytics-query';
import type {
  AttributionParameters,
  AttributionResult,
} from '@/queries/sql/attribution/getAttribution';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';

export function useAttributionQuery(
  params: AnalyticsParameters & Partial<Omit<AttributionParameters, 'startDate' | 'endDate'>>,
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<AttributionResult>('attribution', params, options);
}
