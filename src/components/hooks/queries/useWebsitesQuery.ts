import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useWebsitesQuery(params?: Record<string, any>, options?: ResourceOptions) {
  return usePagedResource('/admin/websites', params, { tags: ['websites'], ...options });
}
