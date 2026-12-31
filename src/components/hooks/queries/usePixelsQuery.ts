import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function usePixelsQuery(
  { teamId }: { teamId?: string },
  params?: Record<string, any>,
  options?: ResourceOptions,
) {
  return usePagedResource(teamId ? `/teams/${teamId}/pixels` : '/pixels', params, {
    tags: ['pixels'],
    ...options,
  });
}
