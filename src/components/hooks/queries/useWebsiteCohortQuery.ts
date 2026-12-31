import { type ResourceOptions, useResource } from '../useResource';
export function useWebsiteCohortQuery(
  websiteId: string,
  cohortId: string,
  options?: ResourceOptions,
) {
  return useResource(`/websites/${websiteId}/segments/${cohortId}`, null, {
    enabled: !!(websiteId && cohortId),
    keepPrevious: true,
    tags: ['cohorts'],
    ...options,
  });
}
