import { usePagedResource } from '../usePagedResource';

export function useTeamMembersQuery(teamId: string) {
  return usePagedResource(`/teams/${teamId}/users`, null, {
    enabled: !!teamId,
    tags: ['teams:members'],
  });
}
