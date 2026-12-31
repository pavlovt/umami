import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useSessionDataValuesQuery(
  websiteId: string,
  propertyName: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const filters = useFilterParameters();

  return useResource<any>(
    `/websites/${websiteId}/session-data/values`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      ...filters,
      propertyName,
    },
    {
      enabled: !!(websiteId && propertyName),
      ...options,
    },
  );
}
