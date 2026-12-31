import type { PageResult } from '@/lib/types';
import { useNavigation } from './useNavigation';
import { type ResourceOptions, useResource } from './useResource';

/** `useResource` for a list in pages: the page, the search and the order come from the URL, as in `usePagedQuery`. */
export function usePagedResource<T = any>(
  path: string,
  params?: object | null,
  options?: ResourceOptions,
) {
  const {
    query: { page, search, orderBy, sortDescending },
  } = useNavigation();

  return useResource<PageResult<T>>(
    path,
    { page, search, orderBy, sortDescending, ...params },
    options,
  );
}
