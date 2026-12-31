import { usePagedResource } from '../usePagedResource';

export function useUserTeamsQuery(userId: string) {
  return usePagedResource(`/users/${userId}/teams`, null, {
    enabled: !!userId,
    tags: ['teams'],
  });
}
