import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function useBoardSharesQuery({ boardId }: { boardId: string }, options?: ResourceOptions) {
  return usePagedResource(`/boards/${boardId}/shares`, null, { tags: ['shares'], ...options });
}
