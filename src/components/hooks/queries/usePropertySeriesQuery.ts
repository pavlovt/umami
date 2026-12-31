import { serializePropertyFilters } from '@/lib/params';
import type { EventDataSeriesPoint, PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';
import type { PropertyDataSource } from './usePropertyFieldsQuery';

export function usePropertySeriesQuery(
  source: PropertyDataSource,
  websiteId: string,
  propertyName: string,
  propertyFilters: PropertyFilter[] = [],
  eventName?: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters({ includePagination: false });

  return useResource<EventDataSeriesPoint[]>(
    source === 'event'
      ? `/websites/${websiteId}/event-data-pivot/property-series`
      : `/websites/${websiteId}/session-data/property-series`,
    {
      ...(source === 'event' ? { eventName } : {}),
      propertyName,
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
