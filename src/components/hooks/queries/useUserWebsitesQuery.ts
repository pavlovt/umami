import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useUserWebsitesQuery(
  { userId, teamId }: { userId?: string; teamId?: string },
  params?: Record<string, any>,
  options?: ResourceOptions,
) {
  return usePagedResource(
    teamId ? `/teams/${teamId}/websites` : userId ? `/users/${userId}/websites` : '/me/websites',
    params,
    { tags: ['websites'], ...options },
  );
}
