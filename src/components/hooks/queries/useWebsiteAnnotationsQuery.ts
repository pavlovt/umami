import { type ResourceOptions, useResource } from '../useResource';
export function useWebsiteAnnotationsQuery(
  websiteId: string,
  params?: Record<string, string | number>,
  options?: ResourceOptions,
) {
  return useResource(`/websites/${websiteId}/annotations`, params, {
    enabled: !!websiteId,
    keepPrevious: true,
    tags: ['annotations'],
    ...options,
  });
}
