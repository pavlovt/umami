import { useResource } from '../useResource';

export function useReplaySavedQuery(websiteId: string, replayId: string) {
  return useResource(`/websites/${websiteId}/replays/saved/${replayId}`, null, {
    enabled: Boolean(websiteId && replayId),
    tags: ['replays'],
  });
}
