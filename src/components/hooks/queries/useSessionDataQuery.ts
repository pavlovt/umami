import { useResource } from '../useResource';

export function useSessionDataQuery(websiteId: string, sessionId: string) {
  return useResource(`/websites/${websiteId}/sessions/${sessionId}/properties`, { websiteId });
}
