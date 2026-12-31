import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';

export function useWebsiteSessionStatsQuery(websiteId: string, options?: ResourceOptions) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const filters = useFilterParameters();

  return useResource(
    `/websites/${websiteId}/sessions/stats`,
    { startAt, endAt, unit, timezone, ...filters },
    { enabled: !!websiteId, tags: ['sessions:stats'], ...options },
  );
}
