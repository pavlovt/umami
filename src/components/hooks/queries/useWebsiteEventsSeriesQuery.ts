import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useWebsiteEventsSeriesQuery(
  websiteId: string,
  params?: { limit?: number },
  options?: ResourceOptions,
) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const filters = useFilterParameters();

  return useResource(
    `/websites/${websiteId}/events/series`,
    { startAt, endAt, unit, timezone, ...filters, ...params },
    { enabled: !!websiteId, ...options },
  );
}
