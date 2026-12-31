# B3: network attacks

Status after the fixes of 2026-12-31: findings 1 to 5 are fixed (`MIGRATION-FINDINGS.md`, U-12, U-15, U-26, U-27). Below is what was found before them, with the lines of that time.

## 1. A realtime answer slower than the interval is never shown (app, with U-12 of torioki; not in master)

- **Where:** `src/components/hooks/useResource.ts:73-85`: the timer calls `api.invalidate({ exact: path })`, and a drop aborts the
  request that is under way and sends it again.
- **What happened:** with answers that take 12 s and `REALTIME_INTERVAL` = 10 s, `/websites/:id/realtime` showed nothing for 54 s: each request ended
  as `net::ERR_ABORTED` 10 s after it was sent and a new one took its place. It never recovers while the server is this slow, and the server does
  the work of each aborted request.
- **Smallest input:** `useResource('/a', {}, { refetchInterval: 100 })` with an answer that takes 120 ms.
- **Reproduce:** `node migration/attacks/b3/slow-interval.mjs`
- **Master:** no. `node migration/attacks/b3/query-core.mjs`: with 100 ms and 120 ms the first data came after 123 ms (a refetch by the interval joins the request under way).

## 2. A page that lost its connection stays empty when the connection is back (app; not in master)

- **Where:** `src/components/hooks/useResource.ts:16,39-46`: `refetchOnFocus` is `false` by default, and torioki has one option for `focus` and `online`.
  The `QueryClient` of master (`src/app/Providers.tsx`) turned off `refetchOnWindowFocus` only, so `refetchOnReconnect` (on by default) and
  `networkMode: 'online'` were in use: a query asked for offline waits and goes on, and a failed or stale one is asked for again.
- **What happened:** connection lost, a website opened, connection back: the page has its menu and an empty body, and 10 s after the `online`
  event no request had been sent. Only a reload or another navigation helps. `WebsiteProvider` returns `null` for it, so there is not even an error.
- **Smallest input:** `useResource('/a')` whose request fails, then `window.dispatchEvent(new Event('online'))`: nothing is sent.
- **Reproduce:** `node migration/attacks/b3/offline.mjs` (requests cut with a route, `offline`/`online` events and `navigator.onLine` simulated)
- **Master:** no. `query-core.mjs`: asked offline: 0 calls, `paused`, 1 call after `online`; a query that had failed: a second call after `online`.
- **Related, a write:** in master a write made offline waits (`isPaused`, the button stays busy) and is sent when the connection is back; now it fails at once
  with "Failed to fetch" in the form, and the typed values stay. A change of behaviour, not clearly a worse one. Not written down in MIGRATION*.md.

## 3. Two writes of one action at once get each other's outcome (torioki, and the app's helpers that trust it; not in master)

- **Where:** torioki `createAction` in `dist/reactive.js:1218` (`if (mine === latest ...) error = thrown; return undefined`), and
  `src/components/hooks/queries/useUpdateAction.ts:31-37`, `useDeleteAction.ts:19-23`, which read `write.error` after `await write.run(...)`.
- **What happened:** `error` belongs to the newest run, not to the run that was awaited. So
  - a first write that fails after a second one was started is given as a success: `mutateAsync` resolves with `undefined` and `onSuccess(undefined)` runs;
  - a first write that succeeds after a second one has failed is given as a failure: `mutateAsync` rejects, `onSuccess` and what follows do not run.
- **In the app:** Admin > Security, "require two-factor": the switch does not move and is not disabled while the write runs, so it is pressed twice. First POST
  succeeds after 3 s, second fails after 0.5 s: the server requires two-factor for all, the switch goes on showing "off", since `api.invalidate(['2fa-status'])`
  was skipped. `TeamTwoFactorSettings.tsx` has the same code. Forms and buttons that are disabled while `isPending` are not reached by this.
- **Smallest input:** `const w = action(api, f); const a = w.run(1); w.run(2)`: there is no way to learn that `a` failed.
- **Reproduce:** `node migration/attacks/b3/overlap.mjs` (library, no browser) and `node migration/attacks/b3/overlap-ui.mjs` (all answers are mocked).
- **Master:** no: `mutateAsync` of TanStack Query gives each call its own promise (`query-core.mjs`, last line: `rejected: no | yes`).
- **Goes past U-13**, which says only that `run` never rejects. The helper can be right without the library: keep the outcome in the function given to `action`.

## 4. Ten components with the same interval send ten requests at each tick, nine of them aborted (app; not in master)

- **Where:** `useResource.ts:73-85`: each component has a timer of its own, and each timer drops the answer, also the request that the timer before it has just sent.
- **What happened:** a board with 10 "RealtimeActiveUsers" of one website: 1 request at first, then in 21 s 20 requests of `/websites/:id/active`, 18 aborted
  (10 per tick, a few ms apart). RealtimeChart gives the same count (20 requests, 18 aborted). The usual case is a board with the realtime chart and the realtime bar: 2 per tick is what follows from the code, not measured.
  The comment above the timer and U-12 ("asks again, with one request") are not right for more than one component.
- **Smallest input:** ten components with `useResource('/a', {}, { refetchInterval: 300 })`, an answer of 60 ms.
- **Reproduce:** `node migration/attacks/b3/board.mjs RealtimeActiveUsers`
- **Master:** no. `query-core.mjs`: ten readers, 1 call at first and 1 at the tick.
- **1 and 4 have one cause.** A timer that asks nothing while a request for the address is under way would solve both.

## 5. A saved form asks twice for what it shows (app and torioki, small; not in master)

- **Where:** `useUpdateAction.ts:24` (`api.post` drops by its path) and then the form's `touch(...)`.
- **What happened:** website settings, save: `POST /websites/:id 200, GET /websites/:id aborted, GET /websites/:id/shares 200, GET /users/:id/websites 200, GET /websites/:id 200`.
  The second drop aborts the request the first one had started. The result on the page is right. `MIGRATION.md` ("What makes an answer old") says of this case
  "With a `touch` after it there is still one request". `/shares` is asked for again too, as it is below the path; master asks only for what `touch` names.
- **Reproduce:** `node migration/attacks/b3/fresh.mjs` (line "renamed:") or `failed-write.mjs`.
- **Master:** one `GET /websites/:id` (by the code: only `touch` changes the keys; not run).

## Held

- **Out of order** (`order.mjs`): range A, B, C with 8 s, 4 s, 0 s; A, B, A; website and back; filter A then B: the number shown is always that of the last choice; the earlier requests are aborted.
- **Failed writes** (`failed-write.mjs`): 500, a 502 of HTML, no connection: the message is in the form, the typed value stays, nothing is asked for again, the next save works.
  An uncaught rejection is in the console (`await mutateAsync` in the submit handler): the old forms have the same `await`.
- **401 in the middle** (`unauthorized.mjs`): what is kept stays shown, the rest shows an error or an empty body, nothing repeats; when the API accepts the token again, the next navigation asks and shows.
  Nothing in master's client code acts on a 401 either.
- **One request for many** (`counts.mjs`, `board.mjs`): no request is sent twice on `/websites`, a website and its realtime page, nor by 10 `WebsiteMetricsBar` or 10 `RealtimeChart` at first. Same with `crypto.subtle` missing, as on plain http.
- **Write, then read** (`fresh.mjs`): a list whose old answer comes 8 s after the write shows the new row; a new name is in the header, the settings and the list at once, within the 60 s of `staleTime`.
- **A failed tick of realtime** (`interval-error.mjs`): an error for one interval, then the content again. By the code of `LoadingPanel`, master shows the same error.
- **`useModified` keys**: every key a hook read in master is a tag of the hook now (compared by script over 69 files, the last few by eye).

## Not covered

- Master was not run in a browser: it was compared by its code and by its library (`query-core.mjs`, 5.108.0 of the pnpm store). Only the dev server was used, not a build.
- `insecure.mjs` found nothing: the reports it opens are GETs. POSTs that read, with no `crypto.subtle`, were not measured.
- A failed save of the board design page: by torioki's code a write that fails drops nothing, but unsaved rows were not tried in the browser.
