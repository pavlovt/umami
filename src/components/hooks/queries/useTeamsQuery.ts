import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useTeamsQuery(params?: Record<string, any>, options?: ResourceOptions) {
  return usePagedResource('/admin/teams', params, { tags: ['teams'], ...options });
}
