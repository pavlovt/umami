import { serializePropertyFilters } from '@/lib/params';
import type { PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useSessionDataPropertiesQuery(
  websiteId: string,
  params?: {
    propertyName?: string;
    propertyFilters?: PropertyFilter[];
  },
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const filters = useFilterParameters({ includePagination: false });
  const { propertyName, propertyFilters = [] } = params || {};

  return useResource<any>(
    `/websites/${websiteId}/session-data/properties`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      propertyName,
      ...serializePropertyFilters(propertyFilters),
      ...filters,
    },
    {
      enabled: !!websiteId,
      ...options,
    },
  );
}
