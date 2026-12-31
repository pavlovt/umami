import { type ResourceOptions, useResource } from '../useResource';

export function useUserQuery(userId: string, options?: ResourceOptions) {
  return useResource(`/users/${userId}`, null, {
    enabled: !!userId,
    keepPrevious: true,
    tags: [`user:${userId}`],
    ...options,
  });
}
