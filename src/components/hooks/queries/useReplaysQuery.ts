import { MAX_PAGING_RESULTS } from '@/lib/constants';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { usePagedResource } from '../usePagedResource';

export function useReplaysQuery(websiteId: string, params?: Record<string, string | number>) {
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const filters = useFilterParameters();

  return usePagedResource(
    `/websites/${websiteId}/replays`,
    {
      startAt,
      endAt,
      unit,
      timezone,
      ...filters,
      ...params,
      maxResults: MAX_PAGING_RESULTS,
    },
    { tags: ['replays'] },
  );
}
