import { type ResourceOptions, useResource } from '../useResource';

export function useTeamQuery(teamId: string, options?: ResourceOptions) {
  return useResource(`/teams/${teamId}`, null, {
    enabled: !!teamId,
    keepPrevious: true,
    tags: [`teams:${teamId}`],
    ...options,
  });
}
