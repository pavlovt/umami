import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { JourneyParameters, JourneyResult } from '@/queries/sql/journeys/getJourney';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';

export function useJourneyQuery(
  params: AnalyticsParameters &
    Partial<Omit<JourneyParameters, 'startDate' | 'endDate'>> & { eventType?: number },
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<JourneyResult[]>('journeys', params, options);
}
