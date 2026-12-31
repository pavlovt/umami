import { MAX_PAGING_RESULTS } from '@/lib/constants';
import { serializePropertyFilters } from '@/lib/params';
import type { PropertyFilter } from '@/lib/types';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useSessionDataPivotQuery(
  websiteId: string,
  propertyName: string,
  propertyFilters: PropertyFilter[] = [],
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters();

  return useResource(
    `/websites/${websiteId}/session-data-pivot`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      propertyName,
      ...serializePropertyFilters(propertyFilters),
      ...params,
      maxResults: MAX_PAGING_RESULTS,
    },
    {
      enabled: !!(websiteId && propertyName),
      ...options,
    },
  );
}
