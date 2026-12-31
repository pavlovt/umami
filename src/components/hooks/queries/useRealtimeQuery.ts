import { REALTIME_INTERVAL } from '@/lib/constants';
import type { RealtimeData } from '@/lib/types';
import { useResource } from '../useResource';

export function useRealtimeQuery(websiteId: string) {
  const { data, isLoading, error } = useResource<RealtimeData>(`/realtime/${websiteId}`, null, {
    enabled: !!websiteId,
    refetchInterval: REALTIME_INTERVAL,
    tags: ['realtime'],
  });

  return { data, isLoading, error };
}
