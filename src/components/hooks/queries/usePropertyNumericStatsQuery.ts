import { serializePropertyFilters } from '@/lib/params';
import type { EventDataNumericStats, PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';
import type { PropertyDataSource } from './usePropertyFieldsQuery';

export function usePropertyNumericStatsQuery(
  source: PropertyDataSource,
  websiteId: string,
  propertyName: string,
  propertyFilters: PropertyFilter[] = [],
  eventName?: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, timezone } = useDateParameters();
  const params = useFilterParameters({ includePagination: false });

  return useResource<EventDataNumericStats>(
    source === 'event'
      ? `/websites/${websiteId}/event-data-pivot/numeric-stats`
      : `/websites/${websiteId}/session-data/numeric-stats`,
    {
      ...(source === 'event' ? { eventName } : {}),
      propertyName,
      startAt,
      endAt,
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
