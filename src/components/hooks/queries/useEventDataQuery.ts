import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useEventDataQuery(websiteId: string, eventId: string, options?: ResourceOptions) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters();

  return useResource(
    `/websites/${websiteId}/event-data/${eventId}`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      ...params,
    },
    {
      enabled: !!(websiteId && eventId),
      ...options,
    },
  );
}
