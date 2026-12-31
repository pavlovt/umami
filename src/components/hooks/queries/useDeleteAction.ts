import { type ApiError, api } from '@/lib/api.rune';
import { buildPath } from '@/lib/url';
import { touch } from '@/store/modified.rune';
import type { WriteOptions } from './useUpdateAction';
import { useWrite } from './useWrite';

/**
 * A DELETE of the API as an `action`: what `useDeleteQuery` was. It drops nothing by itself: the page
 * that deletes what it shows would ask for it again (finding U-14). `touch` says what is old, as before.
 */
export function useDeleteAction<Out = any>(path: string, params?: Record<string, any>) {
  const write = useWrite((url: string) => api.delete<Out>(url, { invalidates: false }));

  async function mutateAsync(_data?: unknown, options?: WriteOptions<Out>) {
    let answer: Out;

    try {
      answer = await write.run(buildPath(path, params));
    } catch (error) {
      if (write.mounted()) {
        void options?.onError?.(error as ApiError);
      }
      throw error;
    }

    if (write.mounted()) {
      void options?.onSuccess?.(answer);
    }

    return answer;
  }

  return {
    mutateAsync,
    mutate: (data?: unknown, options?: WriteOptions<Out>) => {
      mutateAsync(data, options).catch(() => {});
    },
    isPending: write.pending,
    error: write.error,
    touch,
  };
}
