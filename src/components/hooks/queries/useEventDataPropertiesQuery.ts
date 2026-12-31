import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useEventDataPropertiesQuery(websiteId: string, options?: ResourceOptions) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const filters = useFilterParameters({ includePagination: false });

  return useResource<any>(
    `/websites/${websiteId}/event-data/properties`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      ...filters,
    },
    {
      enabled: !!websiteId,
      ...options,
    },
  );
}
