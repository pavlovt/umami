# Caching: the old app and the new one

Old: master `71b7be542` (TanStack Query). New: the port (torioki with re-runes), `src` as of `c04db0229`.

- **Tests**: `src/components/hooks/caching.{reads,refresh,writes}.test.tsx`, 125 of them, with a `fetch` that counts and a
  clock moved by hand. `node migration/caching/old.mjs <clone of master>` runs the same files on master.
  **Old: 125 pass. New: 109 pass, 16 are `test.fails`**, each with a comment that says what differs.
- **Browser**: `OLD=... NEW=... node migration/caching/compare.mjs`, 26 steps on production builds of both, one database, 300 ms for
  each answer of the API. 22 steps send the same requests; the text at the end of every step is the same (that of realtime, step 10, is not compared).
- **Writes**: `node migration/caching/writes.mjs` compares the refresh keys in the source, file by file.

## Result

What the new app **asks for** is what the old one asked for, except when a page is left before its answer (more requests),
answers over 2 million characters, and the subscription after 5 minutes. What it **shows meanwhile** is not the same: the old app put
what it had on the screen at once, the new one shows loaders first, also when the answer is in the cache.

| Browser step                                    | Requests old / new            | Loaders on the screen at once, old / new | For how long, old / new |
| :---------------------------------------------- | :---------------------------- | :--------------------------------------- | :---------------------- |
| Overview again within 60 s                      | 0 / 0                         | 0 / 7                                    | 0 / 308 ms              |
| Back of the browser to the overview             | 0 / 0                         | 0 / 7                                    | 0 / 265 ms              |
| Realtime to the overview                        | 1 / 1                         | 0 / 7                                    | 0 / 272 ms              |
| List of websites within 60 s                    | 0 / 0                         | 0 / 1                                    | 0 / 9 ms                |
| Overview after 61 s                             | 13 / 13                       | 6 / 7                                    | 649 / 1096 ms           |
| Sessions, overview, sessions before the answers | 12 / 15, 12 of the 15 aborted | 6 / 7                                    | 1554 / 2437 ms          |

The times are of one run; they move by some 100 ms from run to run, 0 against 7 loaders does not. That the loaders stay for about
270 ms with nothing to wait for was measured, not explained: the unit tests show one render of loading.

## Behaviour by behaviour

"Same" is: the test passes on both. A step is one of `compare.mjs`.

| Behaviour                                                                 | Old                                                                        | New                                                                                        | Covered by                           |
| :------------------------------------------------------------------------ | :------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :----------------------------------- |
| Same thing on the screen twice                                            | one request                                                                | same                                                                                       | R1, R2, W4                           |
| Back within 60 s: requests                                                | none                                                                       | same                                                                                       | R3, W12, steps 3, 4, 8, 9, 24        |
| **Back within 60 s: screen**                                              | the answer in the first render                                             | **a loader first**                                                                         | R3b fails, steps 3, 4, 8, 9, 11, 24  |
| Back after 60 s: requests                                                 | one                                                                        | same                                                                                       | R4, W12, steps 5, 6                  |
| **Back after 60 s: screen**                                               | the old answer until the new one is there                                  | **a loader until the new one is there**                                                    | R4b, R13, R14b fail, step 6          |
| **A filter changed back**                                                 | its answer at once                                                         | **a loader first**                                                                         | R6b fails                            |
| Page stays open                                                           | asks nothing by itself                                                     | same                                                                                       | R5                                   |
| Other parameters, pages of a list                                         | an answer for each                                                         | same                                                                                       | R6, R17                              |
| **Left before the answer**                                                | the request goes on, its answer is kept                                    | **aborted, asked again on return**                                                         | R7, R8 fail, steps 5, 16             |
| Failure                                                                   | asked once, again by the next page                                         | same                                                                                       | R9                                   |
| **Failed refresh after a return**                                         | the old answer with the error                                              | **the error, no data**                                                                     | R10 fails                            |
| Failed refresh by a timer                                                 | the old answer stays                                                       | same                                                                                       | F11                                  |
| **Hook not enabled, answer in the cache**                                 | shows it                                                                   | **shows nothing**                                                                          | R11 fails                            |
| Kept for 5 minutes, no longer                                             | counted from when the last reader went                                     | the end is the same                                                                        | R12                                  |
| **Of use for 5 minutes**                                                  | shown at once for all of them                                              | **only for the 60 s of `staleTime`**                                                       | R12b fails                           |
| 5 minutes fresh: list charts, Search Console, Google Ads, ads connections | yes                                                                        | same                                                                                       | R18, W12                             |
| Equal answer after a refresh                                              | the same object                                                            | **another object**                                                                         | R15 fails                            |
| Many addresses                                                            | all kept                                                                   | same (300)                                                                                 | R21, R22                             |
| **An answer over 2,000,000 characters**                                   | kept                                                                       | **not kept, asked each time**                                                              | R23 fails                            |
| `keepPreviousData`                                                        | the page before until the next                                             | same                                                                                       | R16, W8                              |
| Two hooks, one address, two keys (websites of a team)                     | two requests                                                               | one: better                                                                                | R19 fails                            |
| Page of a share after the same page of the user                           | the answer of the user                                                     | asks for its own: better                                                                   | R20 fails                            |
| Focus of the tab                                                          | nothing                                                                    | same                                                                                       | F1, steps 12, 13                     |
| Focus: 2FA of oneself, 2FA of a user                                      | asks when older than 60 s                                                  | same                                                                                       | F2                                   |
| Focus: subscription                                                       | asks each time, once                                                       | same                                                                                       | F3                                   |
| Mount: subscription (`refetchOnMount: false`)                             | never asks again while it is on the screen                                 | **asks when it is older than 5 minutes**                                                   | F4; F4b fails                        |
| Connection back                                                           | what is old is asked once, what is fresh is not                            | same                                                                                       | F5, F6, steps 14, 15                 |
| No connection                                                             | a request waits                                                            | same                                                                                       | F7                                   |
| Timer: realtime 10 s, active users 60 s                                   | one request a tick for all, none in a hidden tab, stops with the page      | same                                                                                       | F8 to F11, step 10                   |
| A write alone                                                             | refreshes nothing                                                          | same                                                                                       | W1, W2                               |
| Optimistic update                                                         | there was none                                                             | same                                                                                       | W3                                   |
| `touch(key)`                                                              | asks again for every reader of the key, no other                           | same, 37 hooks                                                                             | W4, W5, W12, steps 19, 21, 23        |
| Change while the answer is under way                                      | asked again, the new one wins                                              | same                                                                                       | W6                                   |
| **A list right after `touch`**                                            | its loader, no rows                                                        | the hook keeps the rows and `isFetching` is true; `DataGrid` shows its loader for that too | W7 fails, steps 21, 23 look the same |
| `invalidateQueries`                                                       | asks again, the answer stays meanwhile                                     | same                                                                                       | W9, W10, W11                         |
| Sign out, other user                                                      | nothing is cleared: `/logout` loads the page anew, which empties the cache | same                                                                                       | steps 25, 26                         |
| Sign in                                                                   | `/auth/verify` once more, and its loader                                   | not sent                                                                                   | steps 1, 26                          |

## Causes

1. **Loader first** (R3b, R6b, R11): `useResource` makes a `resource` for each component (`useResource.ts:69`). It begins empty and gets
   what torioki has only after the first render; with `when` false it never looks. TanStack Query read its cache while rendering.
2. **Loader instead of the old answer** (R4b, R10, R12b, R13, R14b): `staleTime` is in the call (`useResource.ts:61`), so torioki gives an
   older answer to nobody, and the resource has none of its own. In the browser `WebsiteProvider.tsx:18` then hides the whole page,
   so the 12 requests of the overview wait for the website: 1096 ms instead of 649.
3. **Aborted** (R7, R8): torioki aborts a request when its last reader goes. The `queryFn` of the old app did not use the `signal`, so
   TanStack Query let it end and kept the answer.
4. **Another object** (R15): torioki has no `structuralSharing`. An effect or a memo that depends on the data runs again.
5. **Over 2,000,000 characters** (R23): the `maxBodySize` of torioki; `api.rune.ts:87` sets no other.
6. **Subscription** (F4b): `refetchOnMount: false` was ported as a `staleTime` of 5 minutes (`useSubscription.ts:29`). One more request.
7. **`/auth/verify` after a sign-in**: seen in the browser on the old app only. Why it sent it was not traced; nothing needs it.

## What the old app had

Defaults (`src/app/Providers.tsx`): `retry: false`, `refetchOnWindowFocus: false`, `staleTime` 60 s. By default of the library: `gcTime`
5 min, `refetchOnMount` and `refetchOnReconnect` when stale, one request for a key, `structuralSharing`. No `setQueryData`, `onMutate`,
`cancelQueries`, prefetch, infinite query or `clear()` anywhere.

| Other than the default                                    | Queries                                                                                                                                                                                           |
| :-------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `staleTime` 5 min                                         | website, link and pixel list charts; Search Console; Google Ads; ads connections                                                                                                                  |
| `keepPreviousData`                                        | board, dashboard, Google Ads, Search Console, performance chart and metrics, revenue chart, metrics and stats, team, user, website, annotations, cohort(s), segment(s), metrics, expanded metrics |
| `refetchInterval`                                         | realtime 10 s (also `BoardRealtimeActiveUsers`), active users 60 s                                                                                                                                |
| `refetchOnWindowFocus: true`                              | `2fa-status`, `user-2fa-status`                                                                                                                                                                   |
| `refetchOnWindowFocus: 'always'`, `refetchOnMount: false` | subscription                                                                                                                                                                                      |

A `touch(key)` made the key of the query another one; the entry of before stayed until its `gcTime`.

| Write                                                          | Refreshes                                                                                                                                 |
| :------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| API key: add, delete                                           | `api-keys`                                                                                                                                |
| User: add / edit / delete                                      | `users` / `users`, `user:id` / `users`, `users:id` (no reader)                                                                            |
| 2FA of a user: require / reset                                 | drop of the user / drop of its 2FA state                                                                                                  |
| 2FA: global switch, set up, disable                            | drop of `2fa-status`                                                                                                                      |
| Team: add, join, leave, edit, delete                           | `teams`; join and leave also `teams:members`; edit and delete also `teams:id`                                                             |
| Team: member add, edit, remove / require 2FA                   | `teams:members` / drop of the team                                                                                                        |
| Website: add, transfer / edit, replay settings / delete | `websites` / `websites`, `website:id` / `websites`, `websites:id` (no reader)                                                             |
| Board: save, clone / delete; dashboard: save                   | `boards`, `board:id` / `boards`; `dashboard`, `boards`                                                                                    |
| Link, pixel: save / delete                                     | `links`, `link:id` (`pixels`, `pixel:id`) / `links` (`pixels`)                                                                            |
| Share: add, edit, delete                                       | `shares`                                                                                                                                  |
| Segment, cohort, annotation, funnel, goal: save, delete        | `segments`, `cohorts`, `annotations`, `websites:funnels`, `websites:goals`                                                                |
| Replay: save, remove from the saved                            | `replays`                                                                                                                                 |
| Session: delete                                                | `sessions`, `replays`, `revenue-sessions`; drop of session stats, website stats, events, event stats, revenue chart and metrics, realtime |
| Issue of errors: change                                        | drop of the errors of the website                                                                                                         |
| Google Ads: connection changed                                 | drop of `ads-connections`                                                                                                                 |
| Password, sign in, team website remove                         | nothing by the write itself                                                                                                               |

In the port 54 files have the same keys written the same way. The others: a drop by key became one by tag (user, team, errors, ads,
session), the write moved into a hook (board, dashboard, shares), and the `touch` of `teams:id` after a deletion moved from
`TeamDeleteForm` to `TeamManage` and `AdminTeamsTable`.

## Not covered

- The clicks of most writes: the browser does a website (rename, add) and a link (add). For the others the keys are compared in the
  source and each key is tested on its hooks (W12).
- Not in W12: performance, funnel, goal and other reports (`useAnalyticsQuery`), errors, the array, date and numeric series of
  properties, `BoardComponentSelect`, the two share forms, `/auth/verify`.
- Cloud mode in a browser (subscription, Search Console, Google Ads): unit tests only.
- A share in a browser, and a user who changes without a page load, such as a session that ends.
- The size of the cache in memory, and firefox or webkit: chromium only.
