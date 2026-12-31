import type { AnalyticsParameters } from '@/lib/analytics-query';
import type { HeatmapParameters, HeatmapResult } from '@/queries/sql/heatmap/getHeatmap';
import type { ResourceOptions } from '../useResource';
import { useAnalyticsQuery } from './useAnalyticsQuery';

export function useHeatmapQuery(
  params: AnalyticsParameters & Partial<Omit<HeatmapParameters, 'startDate' | 'endDate'>>,
  options?: ResourceOptions,
) {
  return useAnalyticsQuery<HeatmapResult>('heatmaps', params, options);
}
