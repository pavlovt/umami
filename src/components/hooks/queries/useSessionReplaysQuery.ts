import { useDateParameters } from '../useDateParameters';
import { usePagedResource } from '../usePagedResource';

export function useSessionReplaysQuery(websiteId: string, sessionId: string) {
  const { startAt, endAt, unit, timezone } = useDateParameters();

  return usePagedResource(`/websites/${websiteId}/sessions/${sessionId}/replays`, {
    startAt,
    endAt,
    unit,
    timezone,
  });
}
