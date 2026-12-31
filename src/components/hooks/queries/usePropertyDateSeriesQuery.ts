import { serializePropertyFilters } from '@/lib/params';
import type { EventDataDateSeriesPoint, PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';
import type { PropertyDataSource } from './usePropertyFieldsQuery';

export function usePropertyDateSeriesQuery(
  source: PropertyDataSource,
  websiteId: string,
  propertyName: string,
  propertyFilters: PropertyFilter[] = [],
  eventName?: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, timezone } = useDateParameters();
  const params = useFilterParameters({ includePagination: false });

  return useResource<EventDataDateSeriesPoint[]>(
    source === 'event'
      ? `/websites/${websiteId}/event-data-pivot/date-series`
      : `/websites/${websiteId}/session-data/date-series`,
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
