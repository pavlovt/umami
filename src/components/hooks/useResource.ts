import { $effect, $state, useFactory } from '@re-runes/react';
import { type ApiError, api, query, resource } from '@/lib/api.rune';
import { cloud } from '@/lib/cloud.rune';
import { buildPath } from '@/lib/url';

/** The paths a timer of `refetchInterval` is dropping right now. */
const dropping = new Set<string>();

/** For how long an answer is shown without asking again: the `staleTime` the QueryClient had. */
export const STALE_TIME = 60_000;

export interface ResourceOptions {
  /** As `enabled` of TanStack Query: while it is `false` nothing is asked, and what is kept stays shown. */
  enabled?: boolean;
  /** As `placeholderData: keepPreviousData`. Read once, when the component is first rendered. */
  keepPrevious?: boolean;
  /** Ask again so many milliseconds after the last answer or failure, while the tab is shown. */
  refetchInterval?: number;
  /** As `refetchOnWindowFocus: true`. When the connection is back every resource asks (finding U-27). */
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
  const owner = options.client ? cloud : api;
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

  const { loading } = made;

  // `resource` has no `refetchInterval`, and its `refetch()` asks for nothing while the answer is fresh
  // by the `staleTime` of the call. So the answer is dropped, and every resource that shows it asks
  // again (finding U-12). A drop aborts the request under way: the wait begins when that has ended, as
  // with TanStack Query, and of several components that show the answer the first one asks for all.
  $effect(() => {
    if (!refetchInterval || !enabled || loading) {
      return;
    }

    const id = setInterval(() => {
      if (document.hidden || made.loading || dropping.has(path)) {
        return;
      }

      dropping.add(path);
      // When this ends the drop is known to all: they are `loading`.
      void api.invalidate({ exact: path }).finally(() => dropping.delete(path));
    }, refetchInterval);

    return () => clearInterval(id);
  });

  // As `refetchOnReconnect` of TanStack Query, which was on: what failed or is stale is asked for again
  // when the connection is back. torioki has one option for this and for the focus of the tab, which
  // the app does not want (finding U-27).
  $effect(() => {
    let gone = false;

    // It reads the state and not the values of a render: a render while it waits must not end it.
    const again = async () => {
      const { url: shown, cache } = source.call;
      // `refetch()` would be `loading` for a moment also when the answer is fresh.
      const kept = await owner.peek(shown, { cache });

      if (!gone && source.enabled && !made.loading && (made.error || !kept || kept.stale)) {
        void made.refetch();
      }
    };

    window.addEventListener('online', again);

    return () => {
      gone = true;
      window.removeEventListener('online', again);
    };
  });

  // In the render that brings other values the resource still shows the ones before.
  const behind = source.key !== key;
  const data = behind && !keepPrevious ? undefined : (made.current as T | undefined);
  const isFetching = enabled && (behind || loading);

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
