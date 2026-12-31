import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export type PropertyDataSource = 'event' | 'session';

export function usePropertyFieldsQuery(
  source: PropertyDataSource,
  websiteId: string,
  eventName?: string,
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const params = useFilterParameters({ includePagination: false });

  return useResource<any>(
    source === 'event'
      ? `/websites/${websiteId}/event-data/fields`
      : `/websites/${websiteId}/session-data/properties`,
    {
      ...params,
      ...(source === 'event' && eventName ? { eventName } : {}),
      startAt,
      endAt,
      unit,
      timezone,
    },
    {
      enabled: !!websiteId,
      ...options,
    },
  );
}
