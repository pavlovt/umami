import { type ResourceOptions, useResource } from '../useResource';

export function useWebsiteQuery(websiteId?: string, options?: ResourceOptions) {
  return useResource(`/websites/${websiteId}`, null, {
    enabled: !!websiteId,
    keepPrevious: true,
    tags: [`website:${websiteId}`],
    ...options,
  });
}
