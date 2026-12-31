import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';
export function useWebsiteCohortsQuery(
  websiteId: string,
  params?: Record<string, string>,
  options?: ResourceOptions,
) {
  const filters = useFilterParameters();

  return useResource(
    `/websites/${websiteId}/segments`,
    { ...filters, ...params },
    { enabled: !!websiteId, keepPrevious: true, tags: ['cohorts'], ...options },
  );
}
