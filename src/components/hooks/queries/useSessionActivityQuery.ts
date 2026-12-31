import { useResource } from '../useResource';

export function useSessionActivityQuery(
  websiteId: string,
  sessionId: string,
  startDate: Date,
  endDate: Date,
  distinctId?: string,
) {
  return useResource(
    `/websites/${websiteId}/sessions/${sessionId}/activity`,
    {
      startAt: +new Date(startDate),
      endAt: +new Date(endDate),
      ...(distinctId && { distinctId }),
    },
    { enabled: Boolean(websiteId && sessionId && startDate && endDate) },
  );
}
