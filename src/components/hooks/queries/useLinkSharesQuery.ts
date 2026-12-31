import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useLinkSharesQuery({ linkId }: { linkId: string }, options?: ResourceOptions) {
  return usePagedResource(`/links/${linkId}/shares`, null, { tags: ['shares'], ...options });
}
