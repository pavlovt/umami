import { usePagedResource } from '../usePagedResource';

export function useSavedReplaysQuery(websiteId: string) {
  return usePagedResource(`/websites/${websiteId}/replays/saved`, null, { tags: ['replays'] });
}
