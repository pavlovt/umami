import { serializePropertyFilters } from '@/lib/params';
import type { PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useSessionDataActivityStatsQuery(
  websiteId: string,
  propertyName: string,
  propertyFilters: PropertyFilter[] = [],
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters({ includePagination: false });

  return useResource(
    `/websites/${websiteId}/session-data/stats`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      propertyName,
      ...serializePropertyFilters(propertyFilters),
      ...params,
    },
    {
      enabled: !!(websiteId && propertyName),
      ...options,
    },
  );
}
