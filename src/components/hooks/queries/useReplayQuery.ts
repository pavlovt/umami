import { useResource } from '../useResource';

interface ReplayQueryOptions {
  until?: number;
  chunkIndex?: number;
  eventIndex?: number;
}

export function useReplayQuery(
  websiteId: string,
  replayId: string,
  options: ReplayQueryOptions = {},
) {
  const { until, chunkIndex, eventIndex } = options;

  return useResource(
    `/websites/${websiteId}/replays/${replayId}`,
    { until, chunkIndex, eventIndex },
    { enabled: Boolean(websiteId && replayId) },
  );
}
