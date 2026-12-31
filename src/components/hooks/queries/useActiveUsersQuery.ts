import { type ResourceOptions, useResource } from '../useResource';

export function useActiveUsersQuery(websiteId: string, options?: ResourceOptions) {
  return useResource<any>(`/websites/${websiteId}/active`, null, {
    enabled: !!websiteId,
    ...options,
  });
}
