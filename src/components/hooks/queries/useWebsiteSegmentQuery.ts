import { type ResourceOptions, useResource } from '../useResource';
export function useWebsiteSegmentQuery(
  websiteId: string,
  segmentId: string,
  options?: ResourceOptions,
) {
  return useResource(`/websites/${websiteId}/segments/${segmentId}`, null, {
    enabled: !!(websiteId && segmentId),
    keepPrevious: true,
    tags: ['segments'],
    ...options,
  });
}
