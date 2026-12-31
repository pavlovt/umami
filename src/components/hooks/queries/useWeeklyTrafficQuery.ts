import { useFilterParameters } from '@/components/hooks/useFilterParameters';
import { useDateParameters } from '../useDateParameters';
import { useResource } from '../useResource';

export function useWeeklyTrafficQuery(websiteId: string, params?: Record<string, string | number>) {
  const { startAt, endAt, timezone } = useDateParameters();
  const filters = useFilterParameters();

  return useResource(
    `/websites/${websiteId}/sessions/weekly`,
    { startAt, endAt, timezone, ...params, ...filters },
    { tags: ['sessions'] },
  );
}
