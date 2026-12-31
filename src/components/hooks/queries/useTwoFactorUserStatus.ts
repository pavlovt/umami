import { useResource } from '../useResource';

export function useTwoFactorUserStatusQuery(userId: string) {
  return useResource(`/admin/users/${userId}/2fa`, null, {
    refetchOnFocus: true,
    tags: [`user-2fa-status:${userId}`],
  });
}
