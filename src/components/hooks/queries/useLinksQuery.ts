import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useLinksQuery(
  { teamId }: { teamId?: string },
  params?: Record<string, any>,
  options?: ResourceOptions,
) {
  return usePagedResource(teamId ? `/teams/${teamId}/links` : '/links', params, {
    tags: ['links'],
    ...options,
  });
}
