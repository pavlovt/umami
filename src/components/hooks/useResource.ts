import { $effect, $state, useFactory } from '@re-runes/react';
import { type ApiError, api, query, resource } from '@/lib/api.rune';
import { buildPath } from '@/lib/url';

/** For how long an answer is shown without asking again: the `staleTime` the QueryClient had. */
export const STALE_TIME = 60_000;

export interface ResourceOptions {
  /** As `enabled` of TanStack Query: while it is `false` nothing is asked, and what is kept stays shown. */
  enabled?: boolean;
  /** As `placeholderData: keepPreviousData`. Read once, when the component is first rendered. */
  keepPrevious?: boolean;
  /** Ask again every so many milliseconds, while the tab is shown. */
  refetchInterval?: number;
  /** As `refetchOnWindowFocus: true` with `refetchOnReconnect: true`: torioki has one option for both. */
  refetchOnFocus?: boolean;
  staleTime?: number;
  /** The `resource` of another client than the API's, such as `cloudResource`. Read once. */
  client?: typeof resource;
  /**
   * Gives `isPlaceholderData`, as `useQuery` did with `keepPreviousData`. A `resource` does not say
   * whether what it shows is old, so this one is a `query` of torioki (finding U-18). Read once.
   */
  placeholder?: boolean;
  /** The keys of `touch(key)` that make this answer old. */
  tags?: string[];
}

/**
 * A GET of the API as a `resource` of this component: `useResource(path, params, options)` asks
 * for what `get(path, params)` of `useApi` asked for, and gives `data`, `isLoading`, `isFetching`
 * and `error` as `useQuery` of TanStack Query did. See `MIGRATION.md`, "U3: the pattern".
 */
export function useResource<T = any>(
  path: string,
  params?: object | null,
  options: ResourceOptions = {},
) {
  const {
    enabled = true,
    keepPrevious = false,
    refetchInterval,
    refetchOnFocus = false,
    staleTime = STALE_TIME,
    placeholder = false,
  } = options;
  // Not a default in the pattern above: re-runes writes the import as a call (finding U-6).
  const client = options.client ?? resource;
  // The query string is written by the app's own function, as `get` of `useApi` wrote it (finding U-3).
  const url = buildPath(path, params ?? {});
  const tags = options.tags ?? [];
  const key = JSON.stringify([url, enabled, staleTime, tags]);

  // A source follows state, and `path` and `params` are values of this render. They are put into
  // state after each render that changed them (finding U-11).
  const source = $state({ key, enabled, call: { url, cache: { staleTime, tags } } });

  $effect.pre(() => {
    source.call = { url, cache: { staleTime, tags } };
    source.enabled = enabled;
    source.key = key;
  });

  const made = useFactory(() =>
    placeholder
      ? query<T>(() => (source.enabled ? source.call : null), { keepPrevious, refetchOnFocus })
      : client<T>(() => source.call, { when: () => source.enabled, keepPrevious, refetchOnFocus }),
  );

  // `resource` has no `refetchInterval`, and its `refetch()` asks for nothing while the answer is fresh
  // by the `staleTime` of the call. So the answer is dropped, and every resource that shows it asks
  // again, with one request (finding U-12).
  $effect(() => {
    if (!refetchInterval || !enabled) {
      return;
    }

    const id = setInterval(() => {
      if (!document.hidden) {
        void api.invalidate({ exact: path });
      }
    }, refetchInterval);

    return () => clearInterval(id);
  });

  // In the render that brings other values the resource still shows the ones before.
  const behind = source.key !== key;
  const data = behind && !keepPrevious ? undefined : (made.current as T | undefined);
  const isFetching = enabled && (behind || made.loading);

  // `stale` is also true for an answer that is only old by its time, so it counts while one is asked.
  const isPlaceholderData =
    placeholder &&
    data !== undefined &&
    isFetching &&
    (behind || !!(made as { stale?: boolean }).stale);

  return {
    data,
    isPlaceholderData,
    error: behind ? null : ((made.error ?? null) as ApiError | null),
    isFetching,
    isLoading: isFetching && data === undefined,
  };
}

export type ResourceResult<T = any> = ReturnType<typeof useResource<T>>;
