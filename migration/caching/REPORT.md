# Caching: the old app and the new one

Old: master `71b7be542` (TanStack Query). New: the port (torioki with re-runes), `src` as of `5eb63062d`: after the fixes
for the differences that the first version of this report listed (16 tests, 6 browser steps with loaders).

- **Tests**: `src/components/hooks/caching.{reads,refresh,writes}.test.tsx`, 131 of them, with a `fetch` that counts and a
  clock moved by hand. `node migration/caching/old.mjs <clone of master>` runs the same files on master.
  **Old: 131 pass. New: 127 pass, 4 are `test.fails`**: R7 and R8 (a request is aborted), R19 and R20 (the port asks less, or
  is right where master was not).
- **Browser**: `OLD=... NEW=... node migration/caching/compare.mjs`, 26 steps on production builds of both, one database, 300 ms for
  each answer of the API. Run three times, the last on `5eb63062d`. 22 steps send the same requests. The text at the end of every
  step is the same (that of realtime, step 10, is not compared); in the first run step 14 had "Visitors 533" against 534, and
  534 in the step after it.
- **Writes**: `node migration/caching/writes.mjs` compares the refresh keys in the source, file by file.

## Result

What the new app **asks for** is what the old one asked for, except when a page is left before its answer: the request is aborted
and sent again on the way back (steps 5 and 16). What it **shows meanwhile** is the same now: what it has is on the screen at once,
also when it is old and asked for again, and a fresh answer shows no loader. The other two steps that differ are the
`/auth/verify` that only master sends after a sign-in.

| Browser step                                    | Requests old / new            | Loaders on the screen at once, old / new | For how long, old / new |
| :---------------------------------------------- | :---------------------------- | :--------------------------------------- | :---------------------- |
| Overview again within 60 s                      | 0 / 0                         | 0 / 0                                    | 0 / 0                   |
| Back of the browser to the overview             | 0 / 0                         | 0 / 0                                    | 0 / 0                   |
| Realtime to the overview                        | 1 / 1                         | 0 / 0                                    | 0 / 0                   |
| List of websites within 60 s                    | 0 / 0                         | 0 / 0                                    | 0 / 0                   |
| Overview after 61 s                             | 13 / 13                       | 6 / 6                                    | 656 / 677 ms            |
| No connection for 1 s, answers 2 minutes old    | 13 / 13                       | 6 / 6                                    | 626 / 649 ms            |
| Sessions, overview, sessions before the answers | 12 / 15, 12 of the 15 aborted | 6 / 6                                    | 1553 / 2420 ms          |

The numbers are of the third run. In the first two, before `'use no memo'` (finding U-34), the loaders of the new app stayed 200 to
400 ms longer in the two steps that refresh old answers (943 / 1180 and 938 / 1246 ms in the second run); that is gone.

## Behaviour by behaviour

"Same" is: the test passes on both. A step is one of `compare.mjs`.

| Behaviour                                                                                | Old                                                                        | New                                               | Covered by                                                                          |
| :--------------------------------------------------------------------------------------- | :------------------------------------------------------------------------- | :------------------------------------------------ | :---------------------------------------------------------------------------------- |
| Same thing on the screen twice                                                           | one request                                                                | same                                              | R1, R2, W4                                                                          |
| Back within 60 s: requests                                                               | none                                                                       | same                                              | R3, W12, steps 3, 4, 8, 9, 24                                                       |
| Back within 60 s: screen                                                                 | the answer in the first render                                             | same                                              | R3b, steps 3, 4, 8, 9, 11, 24                                                       |
| Back after 60 s: requests                                                                | one                                                                        | same                                              | R4, W12, steps 5, 6                                                                 |
| Back after 60 s: screen                                                                  | the old answer until the new one is there                                  | same, with `isFetching`                           | R4b, R13, R14b, step 6                                                              |
| A filter changed back                                                                    | its answer at once                                                         | same                                              | R6b                                                                                 |
| Page stays open                                                                          | asks nothing by itself                                                     | same                                              | R5                                                                                  |
| Other parameters, pages of a list                                                        | an answer for each                                                         | same                                              | R6, R17                                                                             |
| **Left before the answer**                                                               | the request goes on, its answer is kept                                    | **aborted, asked again on return** (finding U-32) | R7, R8 fail, steps 5, 16                                                            |
| Failure                                                                                  | asked once, again by the next page                                         | same                                              | R9                                                                                  |
| Failed refresh after a return                                                            | the old answer with the error                                              | same                                              | R10                                                                                 |
| Failed refresh by a timer                                                                | the old answer stays                                                       | same                                              | F11                                                                                 |
| Hook not enabled, answer in the cache                                                    | shows it                                                                   | same                                              | R11                                                                                 |
| Kept for 5 minutes, no longer                                                            | counted from when the last reader went                                     | the end is the same                               | R12                                                                                 |
| Of use for 5 minutes                                                                     | shown at once for all of them                                              | same                                              | R12b                                                                                |
| 5 minutes fresh: list charts, Search Console, Google Ads, ads connections                | yes                                                                        | same                                              | R18, W12                                                                            |
| Equal answer after a refresh                                                             | the same object                                                            | same                                              | R15, F5b                                                                            |
| Edits of a board or the dashboard that are not saved, and a refresh with an equal answer | they stay                                                                  | same                                              | F5b; in a browser `online.mjs` of the review (D1)                                   |
| Edit form of a share, and a refresh while it is open                                     | what is typed stays: the share was loaded once                             | same                                              | D2 in `src/components/share/shareForms.test.tsx`; in a browser `shareedit.mjs` (D2) |
| Write of a share whose dialog is closed before the answer                                | `touch('shares')` runs                                                     | same                                              | D3 in `shareForms.test.tsx`                                                         |
| Many addresses                                                                           | all kept                                                                   | same (300)                                        | R21, R22                                                                            |
| An answer over 2,000,000 characters                                                      | kept                                                                       | same: no limit is set                             | R23                                                                                 |
| `keepPreviousData`                                                                       | the page before until the next                                             | same                                              | R16, W8                                                                             |
| `keepPreviousData`, and the next address fails                                           | no data, the error                                                         | same                                              | R16b, R16c                                                                          |
| Two hooks, one address, two keys (websites of a team)                                    | two requests                                                               | one: better                                       | R19 fails                                                                           |
| Page of a share after the same page of the user                                          | the answer of the user                                                     | asks for its own: better                          | R20 fails                                                                           |
| Focus of the tab                                                                         | nothing                                                                    | same                                              | F1, steps 12, 13                                                                    |
| Focus: 2FA of oneself, 2FA of a user                                                     | asks when older than 60 s                                                  | same                                              | F2                                                                                  |
| Focus: subscription                                                                      | asks each time, once                                                       | same                                              | F3                                                                                  |
| Mount: subscription (`refetchOnMount: false`)                                            | never asks again while it is on the screen                                 | same                                              | F4, F4b                                                                             |
| Connection back                                                                          | what is old is asked once, what is fresh is not                            | same                                              | F5, F6, steps 14, 15                                                                |
| No connection                                                                            | a request waits                                                            | same                                              | F7                                                                                  |
| Timer: realtime 10 s, active users 60 s                                                  | one request a tick for all, none in a hidden tab, stops with the page      | same                                              | F8 to F11, step 10                                                                  |
| A write alone                                                                            | refreshes nothing                                                          | same                                              | W1, W2                                                                              |
| Optimistic update                                                                        | there was none                                                             | same                                              | W3                                                                                  |
| `touch(key)`                                                                             | asks again for every reader of the key, no other                           | same, 37 hooks                                    | W4, W5, W12, steps 19, 21, 23                                                       |
| Change while the answer is under way                                                     | asked again, the new one wins                                              | same                                              | W6                                                                                  |
| A list right after `touch`                                                               | its loader, no rows                                                        | same                                              | W7, steps 21, 23                                                                    |
| A page that comes right after `touch`, or after one whose answer was not there yet       | nothing of before, its loader                                              | same                                              | W14, W15                                                                            |
| A drop without `touch` while no page shows the answer, then a page                       | the answer, with `isFetching`                                              | same                                              | W13; in a browser `b2.mjs` of the second review                                     |
| `invalidateQueries`                                                                      | asks again, the answer stays meanwhile                                     | same                                              | W9, W10, W11                                                                        |
| Sign out, other user                                                                     | nothing is cleared: `/logout` loads the page anew, which empties the cache | same                                              | steps 25, 26                                                                        |
| Sign in                                                                                  | `/auth/verify` once more, and its loader                                   | not sent                                          | steps 1, 26                                                                         |

## Causes, and what was done

1. **Loader first** (R3b, R6b, R11): a `resource` of a component began empty. **Fixed:** `useResource` is on `useQuery` of
   `torioki/react`, which takes the call as a value of the render and gives a known answer in the first one. What the query does
   not give is taken from `src/lib/shown.ts` (finding U-31).
2. **Loader instead of the old answer** (R4b, R10, R12b, R13, R14b): **fixed** by the same query, which shows an old answer while it
   asks. torioki keeps an answer for 5 minutes from when it was stored; `src/lib/shown.ts` keeps what is on the screen, and for
   5 minutes after the last component that showed it went, as `gcTime` did (finding U-33).
3. **Aborted** (R7, R8): **not fixed.** A query of torioki aborts its request when its last reader goes, and has no option for it.
   A call of the client beside the query, to keep the request, was tried and taken out: it broke 11 other tests (finding U-32).
4. **Another object** (R15, F5b): **fixed.** A query that stays gives the same object for an equal answer; one that comes later
   does not, so `shareEqual` of `src/lib/shown.ts` does what `structuralSharing` did. This is review D1: the edits of a board
   that are not saved were lost by a refresh.
5. **Over 2,000,000 characters** (R23): **fixed.** `maxBodySize` of both clients (`src/lib/api.rune.ts`, `src/lib/cloud.rune.ts`).
6. **Subscription** (F4b): **fixed.** `refetchOnMount: false` is an option of `useResource` (finding U-19).
7. **`/auth/verify` after a sign-in**: seen in the browser on the old app only. Why it sent it was not traced; nothing needs it.

**Second review, of `src/lib/shown.ts`** (W7, W13 to W15, R16b, R16c). What the helper keeps of the screen did not hear of a drop: after
`api.invalidate` without `touch` a page that came within 60 s showed the answer without `isFetching`, though a request ran. It listens
to both clients now (`api.subscribe`, with the names of `api.where`) and marks the answer as old. A `touch` makes the answers of its key
void by the object, so a page that comes before the drop has ended, or a list of tags that is new at each render, cannot bring one
back; a list shows its loader after a `touch` again, as on master (W7). And with `keepPrevious` the answer of the address before is a
placeholder only: it is not shown beside the error of the next one.

In a browser the fix for `touch` did nothing at first: React Compiler gave the helper's reads of `shown.ts` the answer of the first
render (finding U-34). `useResource` has `'use no memo'` now. The same fault was in the first version of the fixes, so the browser
comparison above was run again after it.

**Review D2 and D3** (not of the cache): the two edit forms of a share took themselves away at each refresh, with what was typed,
and four forms called `touch('shares')` in an `onSuccess` that is dropped when the dialog is closed. Both are as on master now.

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

## On the library builds of 2027-01-01

`@re-runes/*` 0.20.1 and `torioki` 0.31.1 built again (`MIGRATION-FINDINGS.md`, "Retest on the builds of 2027-01-01").

- **Tests:** 206 files, 1748 pass, 7 expected failures: U-5, R7, R8, R19, R20 as before, and two that are new with re-runes
  0.20.1: R16c and the deleted team of `TeamManage.test.tsx` (finding U-35: a request is sent twice). U-7 is over.
- **Later, builds of `fixes-0101b`:** U-35 is fixed, R16c and the deleted team pass again: 1750 pass, 5 expected failures,
  18 smoke flows. `compare.mjs` was not run again with these builds.
- **Browser**, production builds of both: `compare.mjs` gives the requests and loaders of the run before in every step. The steps
  that differ are 1, 5, 14, 16 and 26 as before (step 16: 12 against 15, U-32), and 11, 12, 13 and 15 by the text alone: "312
  Online" against "311 Online", a number of the server at that moment. No page error. `scratchpad/r2/browser.mjs` and
  `migration/attacks/b3/overlap-ui.mjs` give what they gave. The 18 smoke flows pass on the production build; they were not run
  on the dev server this time.
- **What went out:** the outcome that `useWrite` kept for each run (`run(input, { throw: true })` of torioki does it), four
  `'use no memo'` (U-6), the `test.fails` of U-7.
- **What stays, and why:** `src/lib/shown.ts` and the `'use no memo'` of `useResource` (U-31, U-33 and U-34 are as they were);
  the helper's own timer for `refetchInterval` (with the one of `useQuery`, F10 fails: it asks at once when the tab is shown
  again); `invalidates: false` of the writes (U-14, U-15); the listeners for `online` and for the focus (U-19, U-27).
- **Not tried:** the helper on `keyed` resources, which U-21 and U-22 no longer stand against; the share token would have to go
  into the call (U-23).
