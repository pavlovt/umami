import { useToast } from '@umami/react-zen';
import { useState } from 'react';
import { type ApiError, api } from '@/lib/api.rune';
import { touch } from '@/store/modified.rune';
import { useWrite } from './useWrite';

export interface WriteOptions<Out> {
  onSuccess?: (answer: Out) => unknown;
  onError?: (error: ApiError) => unknown;
}

/**
 * A POST of the API as an `action`: what `useUpdateQuery` was. `mutateAsync` rejects with the
 * `ApiError` of a failure, as it did. It drops nothing by itself: a `touch` after it would abort what
 * the drop had just asked for (finding U-15). See `MIGRATION.md`, "U3: the pattern".
 */
export function useUpdateAction<Out = any>(path: string, params?: Record<string, any>) {
  const write = useWrite((input: { path: string; body: Record<string, any> }) =>
    api.post<Out>(input.path, input.body, { invalidates: false }),
  );
  const { toast } = useToast();
  // `action` has no `reset()`: the error that was put away is remembered instead (finding U-17).
  const [dismissed, setDismissed] = useState<unknown>(null);

  async function mutateAsync(data?: Record<string, any> | null, options?: WriteOptions<Out>) {
    // The path and the parameters are those of the render that made this function.
    let answer: Out;

    try {
      answer = await write.run({ path, body: { ...data, ...params } });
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
    mutate: (data?: Record<string, any> | null, options?: WriteOptions<Out>) => {
      mutateAsync(data, options).catch(() => {});
    },
    isPending: write.pending,
    error: write.error === dismissed ? null : write.error,
    reset: () => setDismissed(write.error),
    touch,
    toast,
  };
}
