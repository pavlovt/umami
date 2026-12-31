import { useFactory } from '@re-runes/react';
import { useToast } from '@umami/react-zen';
import { useState } from 'react';
import { type ApiError, action, api } from '@/lib/api.rune';
import { touch } from '@/store/modified.rune';

export interface WriteOptions<Out> {
  onSuccess?: (answer: Out) => unknown;
  onError?: (error: ApiError) => unknown;
}

/**
 * A POST of the API as an `action`: what `useUpdateQuery` was. `mutateAsync` rejects with the
 * `ApiError` of a failure, as it did. See `MIGRATION.md`, "U3: the pattern".
 */
export function useUpdateAction<Out = any>(path: string, params?: Record<string, any>) {
  const write = useFactory(() =>
    action((input: { path: string; body: Record<string, any> }) =>
      api.post<Out>(input.path, input.body),
    ),
  );
  const { toast } = useToast();
  // `action` has no `reset()`: the error that was put away is remembered instead (finding U-17).
  const [dismissed, setDismissed] = useState<unknown>(null);

  async function mutateAsync(data?: Record<string, any> | null, options?: WriteOptions<Out>) {
    // The path and the parameters are those of the render that made this function.
    const answer = (await write.run({ path, body: { ...data, ...params } })) as Out;

    // `run` never rejects: a failure is in `error` (finding U-13).
    if (write.error) {
      void options?.onError?.(write.error as ApiError);
      throw write.error;
    }

    void options?.onSuccess?.(answer);

    return answer;
  }

  return {
    mutateAsync,
    mutate: (data?: Record<string, any> | null, options?: WriteOptions<Out>) => {
      mutateAsync(data, options).catch(() => {});
    },
    isPending: write.pending,
    error: (write.error === dismissed ? null : (write.error ?? null)) as ApiError | null,
    reset: () => setDismissed(write.error),
    touch,
    toast,
  };
}
