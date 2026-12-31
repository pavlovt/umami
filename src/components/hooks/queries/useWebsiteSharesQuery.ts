import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useWebsiteSharesQuery(
  { websiteId }: { websiteId: string },
  options?: ResourceOptions,
) {
  return usePagedResource(`/websites/${websiteId}/shares`, null, { tags: ['shares'], ...options });
}
