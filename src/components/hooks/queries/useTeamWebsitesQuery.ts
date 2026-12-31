import { usePagedResource } from '../usePagedResource';

export function useTeamWebsitesQuery(teamId: string) {
  return usePagedResource(`/teams/${teamId}/websites`, null, { tags: ['websites'] });
}
