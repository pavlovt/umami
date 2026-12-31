# Partition hooks-store-lib: findings (re-runes branch vs master 71b7be542)

Scope: src/components/hooks (incl. queries), src/store, src/lib. Known items in MIGRATION-FINDINGS.md (U-1 to U-30) not repeated.

## HSL-1 · src/components/hooks/useSubscription.ts:36-53
- Precondition -> expected -> actual: cloud user, plan changed while the app stays visible in another browser window; window `focus` fires, tab visibility does not change -> expected (master `refetchOnWindowFocus: 'always'`) the subscription is asked again -> actual only a `visibilitychange` listener exists, so nothing is asked until the tab is hidden and shown again.
- Status: Suspected (code reading; not reproduced).
- Severity: Low. Affects only plan-change visibility, and the usual path (billing opens in a new tab) still triggers visibilitychange.
- Cross-partition assumptions: none.
- Repro: none run.
- Root cause: the replacement listens to `visibilitychange` only; TanStack's focus manager also listened to window `focus`.

## HSL-2 · src/components/hooks/queries/useDeleteAction.ts:17-30 (mutateAsync)
- Precondition -> expected -> actual: a delete fails -> expected (master `useMutation` + `mutate(vars, {onError})`) `options.onError` is called -> actual `mutateAsync` never calls `options.onError` (useUpdateAction does).
- Status: Suspected (code reading). Current callers (LinkDeleteButton and the second caller) pass no onError, so no visible effect today.
- Severity: Low (latent API gap; the `error` return value is still set).
- Repro: none run.
- Root cause: the failure branch of `mutateAsync` lacks the `onError` call present in useUpdateAction.

## Checked with no regression found
- src/lib/api.rune.ts: headers (token read per request, share token and context headers only when shareId and token exist, same as master useApi), error shape (`code`, `status` from `error.error` only, same as master handleResponse), `toAppRoute` rewrite. Tag key and `vary` of the share header.
- src/lib/online.ts and fetchOnline: GET waits for connection, `cache: 'no-cache'` kept.
- src/components/hooks/queries/useWrite.ts: outcome per job object (fixes U-26 shape), mounted guard.
- src/components/hooks/useResource.ts: params via buildPath (undefined/null dropped, as master), enabled gate, keepPrevious, interval invalidation via `exact` place (torioki matches place without query, so all param variants drop).
- Tag coverage: every `touch(key)` in src maps to a tag on a resource that master refreshed through `modified[key]` (checked websites, teams, teams:members, users, user:, website:, links, link:, pixel(s), boards, board:, shares, sessions, replays, segments, cohorts, annotations, api-keys, dashboard, revenue-sessions, websites:goals/funnels via useSavedDefinitionsQuery).
- Query params compared with master for stats, session stats, session, values, pageviews, segment(s), cohorts, weekly traffic, revenue sessions, events, sessions, expanded metrics, metrics, websites, team websites, shares, boards, pixels, replays: same request params, keepPrevious kept where master had keepPreviousData.
- Behaviour change, not a regression: cohorts and segments no longer send `queryKey`/`signal` (TanStack context) as query params, which master did because it spread the query context into params.
- Pre-existing in master, kept as is: useWebsiteCohortsQuery requests `/websites/:id/segments`, not a cohorts path (Suspected, not verified against the API).
- src/store/app.rune.ts, global, cloud.rune.ts, websites, replays, version, dashboard (persisted): no regression found by reading. Dashboard persisted writes go through re-runes' Persisted class (JSON text under the same key, same defaults merge).
- Test run: `node node_modules/vitest/vitest.mjs run src/components/hooks src/store src/lib` -> 76 files passed, 786 tests passed, 1 expected fail (npx shim is broken on this machine: it resolves to C:\work\vitest, so run vitest through node).
