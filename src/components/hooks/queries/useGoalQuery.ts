import type { AnalyticsParameters } from '@/lib/analytics-query';
import type {
  GoalBreakdownData,
  GoalChartData,
  GoalParameters,
  GoalResult,
  GoalSummaryData,
} from '@/queries/sql/goals/getGoal';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';

export function useGoalQuery(
  params: AnalyticsParameters &
    Partial<Omit<GoalParameters, 'startDate' | 'endDate'>> & { id?: string },
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<GoalResult>(
    params.id ? `goals/${params.id}/stats` : 'goals/stats',
    params.id
      ? {
          websiteId: params.websiteId,
          startDate: params.startDate,
          endDate: params.endDate,
          unit: params.unit,
          timezone: params.timezone,
        }
      : params,
    options,
  );
}

export function useGoalChartQuery(
  { websiteId, id }: { websiteId: string; id: string },
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<GoalChartData[]>(`goals/${id}/chart`, { websiteId }, options);
}

export function useGoalSummaryQuery(
  { websiteId, id }: { websiteId: string; id: string },
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<GoalSummaryData>(`goals/${id}/summary`, { websiteId }, options);
}

export function useGoalBreakdownQuery(
  { websiteId, id, field }: { websiteId: string; id: string; field: string },
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<GoalBreakdownData[]>(
    `goals/${id}/breakdown`,
    { websiteId, field },
    options,
  );
}
