import { serializePropertyFilters } from '@/lib/params';
import type { PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';
import type { PropertyDataSource } from './usePropertyFieldsQuery';

export function usePropertyValuesQuery(
  source: PropertyDataSource,
  websiteId: string,
  propertyName: string,
  dataType?: number,
  propertyFilters: PropertyFilter[] = [],
  eventName?: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters({ includePagination: false });

  return useResource<any>(
    source === 'event'
      ? `/websites/${websiteId}/event-data/values`
      : `/websites/${websiteId}/session-data/values`,
    {
      ...params,
      ...(source === 'event' && eventName ? { eventName } : {}),
      startAt,
      endAt,
      unit,
      timezone,
      propertyName,
      dataType,
      ...serializePropertyFilters(propertyFilters),
    },
    {
      enabled: !!(websiteId && propertyName),
      ...options,
    },
  );
}
