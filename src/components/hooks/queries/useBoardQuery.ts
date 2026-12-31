import { type ResourceOptions, useResource } from '../useResource';

export function useBoardQuery(boardId: string, options?: ResourceOptions) {
  return useResource(`/boards/${boardId}`, null, {
    enabled: !!boardId && boardId !== 'create',
    keepPrevious: true,
    tags: [`board:${boardId}`],
    ...options,
  });
}
