import { useEffect, useRef, useState } from 'react';
import { useQuery } from 'torioki/react';
import { type ApiError, api, type resource } from '@/lib/api.rune';
import { cloud } from '@/lib/cloud.rune';
import {
  isFresh,
  markOld,
  nameShown,
  ownData,
  sharedData,
  showData,
  shownAt,
  shownData,
  shownOld,
  shownUnnamed,
} from '@/lib/shown';
import { buildPath } from '@/lib/url';
import { app } from '@/store/app.rune';

/** The paths a timer of `refetchInterval` is dropping right now. */
const dropping = new Set<string>();

/** The addresses that are asked for again because the connection is back. */
const returning = new Set<string>();
const NO_TAGS: string[] = [];

/** A `staleTime` for an answer that is never old by its time: torioki keeps nothing for longer than 24 days. */
const FOREVER = 2_000_000_000;

/** For how long an answer is shown without asking again: the `staleTime` the QueryClient had. */
export const STALE_TIME = 60_000;

// What `src/lib/shown.ts` keeps of the screen hears of each drop of the two clients.
api.subscribe(event => {
  if (event.type === 'invalidate') {
    markOld('api', event.tags);
  }
});
cloud.subscribe(event => {
  if (event.type === 'invalidate') {
    markOld('cloud', event.tags);
  }
});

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
  /**
   * As `refetchOnMount: false`: a component that comes while the answer is on the screen, or was there
   * within the last 5 minutes, asks for nothing, however old the answer is.
   */
  refetchOnMount?: boolean;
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
 * A GET of the API as a query of this component: `useResource(path, params, options)` asks for
 * what `get(path, params)` of `useApi` asked for, and gives `data`, `isLoading`, `isFetching`
 * and `error` as `useQuery` of TanStack Query did. See `MIGRATION.md`, "U3: the pattern".
 */
export function useResource<T = any>(
  path: string,
  params?: object | null,
  options: ResourceOptions = {},
) {
  // Not for React Compiler: the hook reads what `src/lib/shown.ts` keeps, and the clock, in each render.
  // The compiler takes a call with the same arguments for the same answer and gives the one of the
  // first render, so an answer that a `touch` made void stayed on the screen (finding U-34).
  'use no memo';

  const {
    enabled = true,
    keepPrevious = false,
    refetchInterval,
    refetchOnFocus = false,
    staleTime = STALE_TIME,
    placeholder = false,
    refetchOnMount = true,
  } = options;
  const owner = options.client ? cloud : api;
  // The query string is written by the app's own function, as `get` of `useApi` wrote it (finding U-3).
  const url = buildPath(path, params ?? {});
  const tags = options.tags ?? NO_TAGS;
  // A hook writes its tags as a new list at each render: an effect depends on what they say.
  const tagsKey = tags.join('\n');

  // `useQuery` of `torioki/react` takes the call as a value of the render, so it follows props and
  // hooks, and it shows in the first render what the client knows, also when that is old (U-11, U-31).
  // Without `refetchOnMount` only the helper says when to ask: see the effect below.
  const freshFor = refetchOnMount ? staleTime : FOREVER;
  const made = useQuery<T>(owner, enabled ? url : null, {
    staleTime: freshFor,
    tags,
    keepPrevious,
    refetchOnFocus,
  });
  const { loading, storedAt, stale } = made;

  // What the effects below read when an event comes: the query of the last render.
  const latest = useRef({ made, url, enabled, staleTime, tags });

  useEffect(() => {
    latest.current = { made, url, enabled, staleTime, tags };
  });

  // The `refetchInterval` of a query asks twice at a tick when several components show one answer
  // (finding U-28). So the answer is dropped, and every query that shows it asks again (finding U-12).
  // A drop aborts the request under way: the wait begins when that has ended, as with TanStack Query,
  // and of several components that show the answer the first one asks for all.
  useEffect(() => {
    if (!refetchInterval || !enabled || loading) {
      return;
    }

    const id = setInterval(() => {
      if (document.hidden || latest.current.made.loading || dropping.has(path)) {
        return;
      }

      dropping.add(path);
      // When this ends the drop is known to all: they are `loading`.
      void api.invalidate({ exact: path }).finally(() => dropping.delete(path));
    }, refetchInterval);

    return () => clearInterval(id);
  }, [refetchInterval, enabled, loading, path]);

  // As `refetchOnReconnect` of TanStack Query, which was on: what failed or is stale is asked for again
  // when the connection is back. torioki has one option for this and for the focus of the tab, which
  // the app does not want (finding U-27).
  useEffect(() => {
    let gone = false;

    const again = async () => {
      const shown = latest.current;
      // `refetch()` would be `loading` for a moment also when the answer is fresh.
      const kept = await owner.peek(shown.url, {
        cache: { staleTime: shown.staleTime, tags: shown.tags },
      });
      const now = latest.current;

      if (
        !gone &&
        now.enabled &&
        now.url === shown.url &&
        !now.made.loading &&
        !returning.has(shown.url) &&
        (now.made.error || !kept || kept.stale)
      ) {
        // A `refetch()` does not join the one of another component: the first asks for all.
        returning.add(shown.url);
        void now.made.refetch().finally(() => returning.delete(shown.url));
      }
    };

    window.addEventListener('online', again);

    return () => {
      gone = true;
      window.removeEventListener('online', again);
    };
  }, [owner]);

  // The answer of a share is another than the user's for the same address (`vary` of the client).
  const ownerName = options.client ? 'cloud' : 'api';
  const shownKey = `${ownerName} ${app.shareToken?.token ?? ''} ${url}`;
  // An answer that says what is on the screen already is the same object, as with `structuralSharing`.
  // With `keepPrevious` a query gives the answer of the address before, and it gives an answer of
  // before a `touch` until the next one is there: neither is the answer of this address.
  const address = `${ownerName} ${url}`;
  const current = ownData(
    address,
    sharedData(shownKey, made.current as T | undefined, address),
    tags,
    storedAt,
  );

  // `refetchOnMount: false` of TanStack Query still asked when it had nothing: 5 minutes after the last
  // component that showed the answer went. torioki gives the answer for as long as it is fresh, so one
  // that nobody has shown since is dropped when a component comes to it.
  const checked = useRef<string | null>(null);

  useEffect(() => {
    if (checked.current === shownKey) {
      return;
    }

    checked.current = shownKey;

    if (
      !refetchOnMount &&
      enabled &&
      latest.current.made.current !== undefined &&
      shownData(shownKey) === undefined
    ) {
      void owner.invalidate({ exact: path });
    }
  }, [owner, refetchOnMount, enabled, shownKey, path]);

  useEffect(() => {
    if (!enabled || current === undefined) {
      return;
    }

    const list = tagsKey ? tagsKey.split('\n') : NO_TAGS;
    const leave = showData(shownKey, current, storedAt, list, stale);

    // Which drops are for this call is known to the client only.
    if (shownUnnamed(shownKey)) {
      owner.where(url, { cache: { tags: list } }).then(
        place => nameShown(shownKey, place.tags),
        () => {},
      );
    }

    return leave;
  }, [owner, url, shownKey, enabled, current, storedAt, stale, tagsKey]);

  // In the render that brings another address a query shows nothing, also with `keepPrevious`: the
  // answer before comes back one render later. So the helper keeps it too (finding U-31).
  const [last, setLast] = useState<T | undefined>(undefined);

  if (keepPrevious && current !== undefined && current !== last) {
    setLast(current);
  }

  // The answer before is a placeholder while the next one is asked for: a failure shows the error alone.
  const previous = keepPrevious && !made.error ? last : undefined;
  // What the query does not have, or not yet: an answer that is on the screen for longer than torioki
  // keeps one, and what a hook that is not enabled would show. It asks for nothing.
  const data = (current ?? shownData(shownKey) ?? previous) as T | undefined;
  // A query that comes to an answer the client knows is `loading` for a render or two, also when the
  // answer is fresh and nothing is asked. TanStack Query was not fetching then (finding U-31).
  const settled =
    loading &&
    data !== undefined &&
    !made.error &&
    !stale &&
    !returning.has(url) &&
    (current === undefined
      ? !shownOld(shownKey) && isFresh(shownAt(shownKey), freshFor)
      : isFresh(storedAt, freshFor));
  const isFetching = enabled && loading && !settled;

  // The answer of the address before, while the one of this address is asked for. `stale` is also
  // true for an answer that is only old by its time, so it counts while one is asked.
  const before = current === undefined && data !== undefined && data === last;
  const isPlaceholderData =
    placeholder && data !== undefined && isFetching && (before || made.stale);

  return {
    data,
    isPlaceholderData,
    error: (made.error ?? null) as ApiError | null,
    isFetching,
    isLoading: isFetching && data === undefined,
  };
}

export type ResourceResult<T = any> = ReturnType<typeof useResource<T>>;
