import { useFactory } from '@re-runes/react';
import { useToast } from '@umami/react-zen';
import { type ApiError, action, api } from '@/lib/api.rune';
import { touch } from '@/store/modified.rune';

export interface WriteOptions<Out> {
  onSuccess?: (answer: Out) => unknown;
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

  async function mutateAsync(data?: Record<string, any> | null, options?: WriteOptions<Out>) {
    // The path and the parameters are those of the render that made this function.
    const answer = (await write.run({ path, body: { ...data, ...params } })) as Out;

    // `run` never rejects: a failure is in `error` (finding U-13).
    if (write.error) {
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
    error: (write.error ?? null) as ApiError | null,
    touch,
    toast,
  };
}
