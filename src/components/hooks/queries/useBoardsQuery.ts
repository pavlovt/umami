import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useBoardsQuery(
  { teamId }: { teamId?: string },
  params?: Record<string, any>,
  options?: ResourceOptions,
) {
  return usePagedResource(teamId ? `/teams/${teamId}/boards` : '/boards', params, {
    tags: ['boards'],
    ...options,
  });
}
