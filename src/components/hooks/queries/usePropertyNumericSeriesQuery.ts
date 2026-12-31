import { serializePropertyFilters } from '@/lib/params';
import type { PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';
import type { PropertyDataSource } from './usePropertyFieldsQuery';

export function usePropertyNumericSeriesQuery(
  source: PropertyDataSource,
  websiteId: string,
  propertyName: string,
  metric: 'sum' | 'avg' | 'count',
  propertyFilters: PropertyFilter[] = [],
  eventName?: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters({ includePagination: false });

  return useResource<any>(
    source === 'event'
      ? `/websites/${websiteId}/event-data-pivot/numeric-series`
      : `/websites/${websiteId}/session-data/numeric-series`,
    {
      ...(source === 'event' ? { eventName } : {}),
      propertyName,
      metric,
      startAt,
      endAt,
      unit,
      timezone,
      ...serializePropertyFilters(propertyFilters),
      ...params,
    },
    {
      enabled: !!(websiteId && propertyName && (source === 'session' || eventName)),
      ...options,
    },
  );
}
