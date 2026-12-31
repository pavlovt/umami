import { useResource } from '../useResource';

export function useWebsiteSessionQuery(websiteId: string, sessionId: string | undefined) {
  return useResource(`/websites/${websiteId}/sessions/${sessionId}`, null, {
    enabled: Boolean(websiteId && sessionId),
  });
}
