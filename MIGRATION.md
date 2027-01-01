# Umami on re-runes and torioki

## Status (2026-12-31): the port is finished

**Done**
- Baseline, inventory and smoke flows of the old app (G1 to G4: `MIGRATION-BASELINE.md`, `MIGRATION-INVENTORY.md`,
  `migration/smoke/`).
- The port: the way in (U1), the stores (U2), the pattern for data (U3), every query and write (U4), the components
  package (U5) and the measurements (U6, at the end of `MIGRATION-BASELINE.md`). TanStack Query, `useApi`, zustand
  and immer are out of `package.json`.
- Attack runs B1 to B6 (`migration/attacks/`): the port regressions they found are fixed.
- The caching of the old and the new app compared, and its differences fixed but for one (`migration/caching/REPORT.md`).

**Not done**
- The branch needs the local builds of re-runes and torioki in `C:\work\builds\fixes-0101` (0.20.1 and 0.31.1 built again, 2027-01-01; `overrides` of `pnpm-workspace.yaml`;
  `MIGRATION-FINDINGS.md`, "Versions"): it does not install on a machine without them.
- A request is aborted when its page is left, where the old app let it finish (U-32; R7 and R8 are `test.fails`).
- The other expected failures: U-5 (every reader of `useModified` renders for any `touch`), U-35 (a request sent twice: two tests, new with re-runes 0.20.1), and R19 and R20,
  where the port asks in another way than the old app, and better (caching report).
- Bugs that master has too are not fixed: B4-1, B4-2, B1-2 and those of B2 and B6 (end of `MIGRATION-FINDINGS.md`).
- A production stack points at wrong lines in compiled components (B5-F1).
- `touch` and `useModified` are still there.
- Not covered: the list in `migration/caching/REPORT.md`, "Not covered" (most writes in a browser, Cloud mode in a
  browser, firefox and webkit).

**How to run:** "Running it" below. Branch `re-runes`; `master` stays equal to upstream. The repository is at
`C:\work\umami`. The database is in memory: after `docker compose stop` run migrate and `seed.mjs` again.

## Replacements in numbers

Counted over `src/` without tests and `src/test`, `71b7be542` against `b5bf5dc85`. A number is call sites.

| Before | Now |
| :--- | :--- |
| 8 zustand stores (6 in `src/store`, 2 in hooks) | 8 rune files in `src/store`: `app`, `cache`, `dashboard`, `global`, `modified`, `replays`, `version`, `websites` |
| `useQuery` of TanStack: 64, in 63 files | none. `useResource` of the app: 68, in 66 files (on `useQuery` of `torioki/react`); `useLoginQuery` is a torioki `resource` |
| `usePagedQuery`: 21 | `usePagedResource`: 21 |
| `useAnalyticsQuery`: 17 | 15, itself on `useResource`; the two performance queries call `useResource` |
| `useMutation`: 6 (3 in components, 3 in base hooks) | none. The boards and the dashboard use `useUpdateAction`, `ErrorIssuePage` an `action`, the 3 base hooks are `useUpdateAction`, `useDeleteAction` and `useWrite` for the two-factor code |
| `useUpdateQuery`: 33 | `useUpdateAction`: 39 (also the 6 files that sent a bare `post` or had their own `useMutation`) |
| `useDeleteQuery`: 18 | `useDeleteAction`: 18 |
| `useInfiniteQuery`: 0 | 0 |
| `'use no memo'`: none | 46 directives in 44 files (50 in 48 before the builds of 2027-01-01: U-6 is fixed) |
| `src/`: 117,966 lines in 1269 files | 118,104 lines in 1276 files (243 files changed, 2534 lines added, 2396 removed) |

**Dependencies of `package.json`.** Removed: `@tanstack/react-query`, `immer`, `zustand`. Added: `@re-runes/core`,
`@re-runes/react`, `torioki`, and `eslint` with `@typescript-eslint/parser` for `lint:runes`. `package.components.json`
got peer dependencies on `react`, `torioki` and the two re-runes packages. `@umami/react-zen` still brings `zustand`, and
the lock file still names `@tanstack/react-query`, as an optional peer of `@re-runes/react`.

`'use no memo'` is where React Compiler refuses the function or gives a wrong one (U-34). Find the files with
`git grep -l "^ *'use no memo'" -- src`.

## Running it

Once (the repository pins pnpm 12.3.4):

```sh
npx -y pnpm@12.3.4 install --frozen-lockfile
npx -y pnpm@12.3.4 run build:db
npx -y pnpm@12.3.4 run build:packages
```

`.env`: `DATABASE_URL=postgresql://umami:umami@127.0.0.1:3132/umami`, `APP_SECRET`, `PORT=3100`,
`DISABLE_TELEMETRY=1`.

Then, each time:

```sh
docker compose -f migration/docker-compose.yml up -d --wait
node node_modules/prisma/build/index.js migrate deploy
node node_modules/next/dist/bin/next dev --turbo -p 3100
node migration/seed.mjs
```

To measure, build and serve production beside the dev server (in a clone, so that `next build` does not write the
`.next` of the dev server): `next build --turbo`, `next start -p 3131`, then
`BASE_URL=http://localhost:3131 node migration/measure.mjs`.

The database is kept in memory, so migrate and seed again after a restart. `seed.mjs` sets the local test
users (`admin`, `second`) and creates two sites with 30 days of data, a team, a board, a goal and a link.

On the development machine the first read of every file in `node_modules` took about 300 ms (antivirus),
so a first start took many minutes.

## U1: the way in (done 2026-12-31)

**What is set up**
- `@re-runes/core` and `@re-runes/react` 0.19.0 and `torioki` 0.31.1, from npm. They were a day old, so pnpm put
  the three into `minimumReleaseAgeExclude` of `pnpm-workspace.yaml` by itself.
- `next.config.ts`: `withReRunes(...)` around the config that `withNextIntl` gives, and
  `reactCompiler: { panicThreshold: 'all_errors' }`.
- `vitest.config.ts`: `reRunes()` of `@re-runes/react/vite` first, so rune files are compiled in the tests.
- `eslint.config.js` and `pnpm lint:runes` (`eslint src`): ESLint 10 with `@typescript-eslint/parser` and only
  `reRunes.configs.recommended`. Biome stays the linter of the repository. It reports nothing today.
- `src/lib/api.rune.ts`: the one client, `api`, and `query`, `action`, `stream` and `resource` of `bind(api)`.
  `src/lib/api.rune.test.ts` holds what it has to keep.
- `src/app/logout/LogoutPage.tsx` is the first component on it: `api.post('/auth/logout', {})`.

**The client beside `useApi` and `src/lib/fetch`**
- A path is joined as `getApiUrl` does. With `API_URL` set, `/auth/...` still goes to the app (finding U-1).
- `accept`, `content-type: application/json` and `authorization: Bearer <token>` on every request, the token read
  from `localStorage` for each one (`Bearer undefined` with no token, as today).
- The share headers are read from the store for each request. `useApi` reads them when a component renders and
  keeps the first value in its memoized callbacks, so this differs for a component that stays mounted while the
  share is set or cleared. `cache: { vary: [SHARE_TOKEN_HEADER] }` keeps a share's answers apart from the user's.
- `fetch` gets `cache: 'no-cache'`, through a `fetch` wrapper (finding U-2). No `staleTime` on the client: a plain
  `api.get` asks the server each time, as a bare `get` does today. U3 decides where the 60 s of the QueryClient go.
- A failure: `Error` with the `message`, `code` and `status` of the answer's `error` (`ApiError`), the
  `ToriokiError` as its `cause`. A failure of the network or a body that is not JSON rejects with what `fetch` or
  the parser threw, as today.
- Not the same, for U3 to mind: `api.post(url)` with no body sends none (`post(url)` sends `{}`, so write
  `api.post(url, {})`); an empty answer gives `undefined` (today `res.json()` throws); the query string of a
  list, `NaN`, an object or a date (finding U-3).

**`torioki/next` is not used: the app has no server-side use for it.** The token is in `localStorage` and goes in
the `authorization` header, so a Server Component never knows who asks. The six Server Components that read data
(`links/[linkId]`, `pixels/[pixelId]`, `websites/[websiteId]/layout`, `console/[websiteId]`) read the database
with Prisma, not the API. Nothing is fetched while a page is rendered on the server, before or after.

**React Compiler (X11).** With `all_errors` the app as it was does not compile: 157 errors in 117 functions of
114 files, none of them from re-runes.

| Errors | Reason |
| ---: | :--- |
| 67 | a hook taken from what a hook gave (`const { get, useQuery } = useApi()`) |
| 52 | existing `useMemo`/`useCallback` could not be preserved |
| 10 | "Expected the first argument to be an inline function expression" |
| 6 | a ref read during render |
| 8 | `try` with `finally`, or without `catch` |
| 4 | a write to a variable outside the component |
| 10 | other syntax the compiler does not take |

Each of those functions got `'use no memo';` as its first statement, by a script, and nothing else was changed:
they run as before, when the compiler was off. A directive at the top of the file is not enough, the compiler
still fails the build for a function below it. **When a function with `'use no memo'` is ported, take the
directive out**: the build then says whether it compiles. `LogoutPage` was the first (its `try`/`finally` moved
out of the component). Every new and every ported function is compiled at `all_errors`.

**Turbopack (X9): it works in `next dev --turbo` and `next build --turbo`.** Checked in both with a page that was
not kept: `$state` and `$derived` in a rune file read by a component, `$state` and `$derived` in the component, and
a bound `resource` whose source reads `$state` (three requests for three values, with the headers above). No
warning of re-runes or React in the console.

**Checks after U1:** type check 0 errors; 197 test files, 1567 tests pass (8 new, of the client); `biome lint .`
as in the baseline (9 errors, 14 warnings, 8 infos); `eslint src` clean; `next build --turbo` succeeds; the smoke
flows pass on the dev server (18) and on the production build (18, with `SMOKE_PRODUCTION=1`).

**The dev server** on port 3100 did not come back after `next.config.ts` changed; it was started again by hand.

## U2: the stores (done 2026-12-31)

Nothing in `src` imports `zustand` or `immer`, and both are out of `package.json` (`@umami/react-zen` has
`zustand` as its own dependency, so it stays in `node_modules`). A store is now an object that is read where it is
used: no hook, no selector, no `getState`/`setState`. The functions that change a store kept their names.

| Before | Now | What it became |
| :--- | :--- | :--- |
| `src/store/app.ts`, `useApp` | `src/store/app.rune.ts`, `app` | An object with getters over `$state` (the settings) and `$state.raw` (`share`, `shareToken`, `user`: answers of the API, kept as they came). `useApp(s => s.locale)` is `app.locale`; `useApp.getState()` is `app` |
| `src/store/cache.ts`, `useCache` | `cache.rune.ts`, `cache` | `$state<Record<string, any>>({})`. No reader, as before |
| `src/store/dashboard.ts`, `useDashboard` | `dashboard.rune.ts`, `dashboard` | `persisted('umami.dashboard', ...)`, read at `dashboard.current`; `deserialize` lays what is stored over the defaults. No reader, as before |
| `src/store/replays.ts`, `useReplays` | `replays.rune.ts`, `replayList` | Getters over `$state` (`websiteId`, `source`) and `$state.raw` (the rows) |
| `src/store/version.ts`, `useVersion` | `version.rune.ts`, `version` | `$state({...})`; `checkVersion` assigns the fields where it used `produce` |
| `src/store/websites.ts`, `useWebsites` | `websites.rune.ts`, `websites` | `$state<Record<string, WebsiteState>>({})`, changed in place. No reader, as before |
| the store in `useModified.ts` | `src/store/modified.rune.ts`, `modified` | `$state<Record<string, number>>({})`. `useModified(key)` and `touch` stay, for the query hooks of U3 |
| the store in `useGlobalState.ts` | `src/store/global.rune.ts`, `globalState` | `$state<Record<string, any>>({})`. `useGlobalState(key, first)` stays; its first value is stored in an effect, not while rendering (finding U-9) |
| `produce` in `BoardEditBody`, `BoardEditRow` | `changeParameters(draft => ...)` of the board context | `BoardProvider` and `DashboardProvider` keep the board in `$state` of the component, and run the same functions on it. `boardRef` is gone: a handler reads the state as it is now; `saveBoard` sends `$state.snapshot` of it |

**Settings in the browser.** The app store reads `umami.locale`, `umami.timezone`, `umami.timeFormat`,
`umami.date-range` and `umami.theme` with `getItem` when it loads, as before, and the callers write them with
`setItem`, as before. So what today's app stored applies, and the form is the same. `umami.theme` has no reader:
the theme that is shown is react-zen's, under the key `theme`, and U2 did not touch it. `persisted` was tried
for these settings and taken out: it follows other tabs, and the smoke flow "two tabs" pins that a tab does not
(finding U-8). Hydration is therefore as it was: the store has the stored values when the page hydrates. On
`/login` with a stored German locale, 24 h clock, Tokyo timezone and dark theme the browser's console had no
hydration warning and no warning of re-runes (checked with a script, dev server).

**Outside React.** `src/lib/api.rune.ts` reads `app.share` and `app.shareToken` for each request. `touch`, the
setters and `checkVersion` are plain functions, called from handlers and effects as before.

**`'use no memo'`.** Taken out of `useLocale`, which compiles. Left in `useApi`, `useSubscription`,
`useLoginQuery`, `useShareTokenQuery`, `BoardProvider` and `DashboardProvider`: the compiler still refuses them
(a hook taken from `useApi()`, which is U3's; `useApi` also for finding U-6). Added to four functions that U2 did
not port and that compiled after U1: `TeamMemberAddForm`, `PropertyFilterBar`, `PropertyFilterRecord`,
`ErrorStats` (finding U-6). `UpdateNotice`: its `useCallback` became a plain function, for the same finding.

**Awkward**
- A read by a computed key follows the whole object, so every reader of `useModified` renders for any `touch`
  (finding U-5; a `test.fails` in `useModified.test.ts` keeps what the app had).
- Tests that pinned identity (`toBe(user)`, `toBe(share)`) hold only because those fields are `$state.raw`; in
  `$state` an object that is read back is not the one that was put in.
- A test resets a store by assigning its fields or deleting its keys; there is no `setState(initial, true)`.
- The line numbers of React Compiler's errors in `next build --turbo` are of the code re-runes wrote.
- immer's all-or-nothing is gone (finding U-10).

**Tests.** The six store tests are `*.rune.test.ts` with the cases of before, plus: settings stored by the app
of before are applied, bad or empty stored values give the defaults, the store does not write storage, another
tab is not followed, the clock format follows a stored setting, rows of replays keep their identity. New:
`useModified.test.ts`, `useGlobalState.test.ts`. The mocks of `@/store/app` in `useApi.test.ts` and
`useSubscription.test.ts` give an `app` object.

**Checks after U2:** type check 0 errors; `eslint src` clean; `biome lint .` as in the baseline (9 errors, 14 warnings,
8 infos); `next build --turbo` succeeds; the smoke flows pass on the dev server (18). Tests: 199 files, 1584 pass, 1 is an expected failure (`test.fails`, finding U-5) and 1
fails: `Journey.test.tsx`, which U2 did not touch (finding U-7, left so). Not run: the smoke flows on the
production build (`SMOKE_PRODUCTION=1`); the update notice (it shows only in a production build), and the rows
and columns of the board editor by hand: the smoke flow "boards: create, edit and delete" passes, and whether it
adds or removes a row or a column was not looked at.

## U3: the pattern (done 2026-12-31)

Four query hooks and three forms are on torioki, as the examples. The rest is on TanStack Query, and both work
in one page. The helpers:

| File | What it is |
| :--- | :--- |
| `src/components/hooks/useResource.ts` | `useResource<T>(path, params, options)`: a GET as a `useQuery` of `torioki/react` (a bound `resource` until the caching fixes, see below). Gives `{ data, isLoading, isFetching, error }`, as `useQuery` did, so the components that read a hook do not change |
| `src/components/hooks/usePagedResource.ts` | the same with `page, search, orderBy, sortDescending` of the URL before the parameters: what `usePagedQuery` was |
| `src/components/hooks/queries/useUpdateAction.ts` | a POST as an `action`: what `useUpdateQuery` was (`mutateAsync`, `mutate`, `isPending`, `error`, `touch`, `toast`) |
| `src/components/hooks/queries/useDeleteAction.ts` | a DELETE as an `action`: what `useDeleteQuery` was |
| `src/components/hooks/queries/useWrite.ts` | the `action` under the two: each run has its own outcome (finding U-26), and waits for the connection |
| `src/lib/online.ts` | the wait for the connection, for the GETs of both clients and for `useWrite` (finding U-27) |
| `src/lib/shown.ts` | what the data hooks have on the screen, by address: kept for 5 minutes after its last reader went, and an equal answer is the same object (findings U-31 and U-33) |
| `src/store/modified.rune.ts` | `touch(key)` also drops the answers of torioki that have `key` as a tag |

Tests: `src/components/hooks/useResource.test.tsx` (15), at `fetch`.

**What the QueryClient gave, and where it is now**

| Before | Now |
| :--- | :--- |
| `staleTime` 60 s | `useResource` gives `staleTime: 60_000` to its query (`options.staleTime` for another). A bare `api.get` still asks each time |
| `retry: false` | torioki does not retry unless told |
| `refetchOnWindowFocus: false` | `refetchOnFocus` of a resource is off |
| `refetchOnReconnect` (on by default) | a listener for `online` in `useResource`: what failed or is stale is asked for again (finding U-27) |
| `networkMode: 'online'` (the default) | between `offline` and `online` a GET waits in the `fetch` of the client, a write in `useWrite` |
| `gcTime` 5 min | torioki counts its 5 minutes from when the answer was stored. `src/lib/shown.ts` keeps what is on the screen, and for 5 minutes after the last component that showed it went; `touch(key)` empties it for the key |
| the answer in the first render, an old one while it is asked again | `useQuery` of `torioki/react`, and `src/lib/shown.ts` for what the query does not give |
| `structuralSharing` | `shareEqual` of `src/lib/shown.ts` |
| `refetchOnMount: false` | the option of the same name of `useResource` (`useSubscription`) |
| no limit on the length of an answer | `maxBodySize` of both clients |
| a request goes on when its page is left | **not there**: a query aborts it (finding U-32) |
| one request for many readers | torioki shares the request and the answer by the address |
| `data`, `isLoading`, `isFetching`, `error` | `current`; `loading` with no data; `loading`; `error` or `null`. An error is the `ApiError` of the client: `message`, `code`, `status` |

**Each kind, before and after**

1. **A plain query** (`useWebsiteQuery`). The key and the `queryFn` become the path. The key of `useModified` becomes a tag.

   ```ts
   // before
   const { get, useQuery } = useApi();
   const { modified } = useModified(`website:${websiteId}`);
   return useQuery({ queryKey: ['website', { websiteId, modified }], queryFn: () => get(`/websites/${websiteId}`),
     enabled: !!websiteId, placeholderData: keepPreviousData, ...options });
   // after
   return useResource(`/websites/${websiteId}`, null,
     { enabled: !!websiteId, keepPrevious: true, tags: [`website:${websiteId}`], ...options });
   ```

2. **Filters and a date range** (`useWebsiteStatsQuery`). The hooks that read the URL stay. The second argument of
   `get` becomes the second argument of `useResource`, as it is. Nothing of the key is written: the address is the key.

   ```ts
   return useResource<WebsiteStatsData>(`/websites/${websiteId}/stats`, { compare, startAt, endAt, ...filters },
     { enabled: !!websiteId, tags: ['websites:stats'], ...options });
   ```

3. **A list in pages** (`useUserWebsitesQuery`): `usePagedQuery({ queryKey, queryFn: pageParams => get(path, { ...pageParams, ...params }) })`
   becomes `usePagedResource(path, params, { tags: ['websites'], ...options })`. `DataGrid` takes what either gives.

4. **`refetchInterval`** (`useRealtimeQuery`): the option of the same name of `useResource`. As before, the wait begins after an answer, a slow
   request is not aborted, and components that show one answer send one request for each tick (finding U-12, corrected after B3).

5. **A write** (`WebsiteAddForm`, `WebsiteEditForm`, `WebsiteDeleteForm`): `useUpdateQuery` becomes `useUpdateAction` and
   `useDeleteQuery` becomes `useDeleteAction`, with the same arguments. The form does not change: `mutateAsync(data, { onSuccess })`,
   `touch(...)`, `error`, `isPending` are as before. Leave every `touch` in.

6. **A query that waits** (`enabled`): `enabled` is an option of `useResource`, and the caller's options are spread last, so
   a caller's `enabled` takes the place of the hook's, as before. While it is `false` nothing is asked and `isLoading` is `false`.

**What makes an answer old, while both are in the app**

| Who writes | Who reads | How it is refreshed |
| :--- | :--- | :--- |
| any | a TanStack hook with `modified` in its key | `touch(key)`, as before |
| any | a hook on torioki | `touch(key)`: the hook has `tags: [key]` |
| any | a TanStack hook that `queryClient.invalidateQueries` names | that call stays |
| any | a hook on torioki that `invalidateQueries` named | the hook has the first part of its old key as a tag, and the place that calls `invalidateQueries` also calls `api.invalidate({ tags: [...] })` (`SessionDeleteButton` is the example) |
| `useUpdateAction`, `useDeleteAction` | | nothing by itself (findings U-14 and U-15): `touch` only, as before. Until B3 a POST dropped its path; the `touch` after it then aborted a request and sent it again |
| a bare `api.post`, `put`, `patch`, `delete` | a hook on torioki at or below its path, or the list above it | by itself, unless it has `invalidates: false` |

**Rules for the port of a hook**

- Take out `useApi`, `useModified` and `'use no memo'`. Keep the name, the arguments and what the hook returns.
- A tag for each key of `useModified` the hook read, and the first part of its `queryKey` if an `invalidateQueries` names it
  (`MIGRATION-INVENTORY.md`, flag `invalidated`).
- `placeholderData: keepPreviousData` is `keepPrevious: true`. It is read once, so it cannot depend on the arguments.
- The type of the options is `ResourceOptions`. The callers pass only `enabled` and `refetchInterval`.
- A test that mocked `useApi().useQuery` reads the request at `fetch` instead (`WebsiteSelect.test.tsx`).

**Traps**

- **The query string** is written by `buildPath` of the app inside `useResource`, so it is the one of before: a list as
  `a=1%2C2`, no `NaN`, `null` or `undefined`. Do not give `query` to torioki for a call that was a `get(path, params)` (finding U-3).
- **A POST without a body**: `api.post(url)` sends none, `post(url)` of `useApi` sent `{}`. `useUpdateAction` always sends an object.
  For a bare `post(url)` write `api.post(url, {})`.
- **An empty answer** gives `undefined` where `res.json()` threw.
- **`run` of an action never rejects.** `mutateAsync` of the two helpers does. Do not call `run` in a form that goes on after it, and do not read `error` after it: that is of the newest run (findings U-13 and U-26). Use `useWrite`.
- **A bare write of the client drops what is below its path** (the two helpers do not): after `api.post('/websites/{id}')` every answer of `/websites/{id}/...` that is shown is asked for again, which the app did not do.
- **`select`, `isPlaceholderData`, `refetchOnWindowFocus: true`, `refetchOnMount: false`, a POST as a query** (`useLoginQuery`),
  and the hooks that ask another server with `httpGet` have no example yet: stop and ask when a hook needs one.
- **A hook does not make a resource by itself**: `resource(...)` in the body of a hook is made again for each render, and a
  source does not follow a prop (finding U-11). Go through `useResource`.

**What differs from before**

- A request is aborted when the last component that reads it goes, and is sent again on the way back (finding U-32).
- `enabled: false` shows what is on the screen for its address, or was within the last 5 minutes, as before.

**Changed for the caching (2026-12-31, `migration/caching/REPORT.md`).** The helper was a bound `resource` for each component, which
began empty: a loader first, also for a fresh answer, and no old answer while it is asked again. It is a `useQuery` of
`torioki/react` now, so the `$state` and the `$effect.pre` of U-11 are gone, and its effects are `useEffect`. What a query does
not do is in the helper and in `src/lib/shown.ts`:

- a render with nothing in it when the address changes (also with `keepPrevious`), and `loading` for a fresh answer (U-31);
- answers on the screen for longer than 5 minutes, and an equal answer as the same object for a component that comes later (U-33);
- `refetchOnMount: false`: a `staleTime` of 23 days, and a drop when nothing showed the answer for 5 minutes (U-19);
- a drop: `shown.ts` listens to both clients and marks what it keeps as old (data stays, `isFetching`); a `touch` makes the answers
  of its key void, so a hook without `keepPrevious` has no data and `isLoading` after it, as a new key gave;
- `keepPrevious`: the query gives the answer of the address before also beside the error of the next one; the helper shows it
  only while the next one is asked for;
- the return of the connection: one `refetch()` for an address, as two queries of one address send two (U-28);
- `refetchInterval`: the timer of the helper, as before (U-12, U-28).

`useResource` has `'use no memo'`: it reads `src/lib/shown.ts` and the clock in each render, and React Compiler gave such a read the
answer of the first render (finding U-34). A hook that reads state of a module while it renders needs the same, and a check in a
browser: Vitest does not run the compiler.

A form that reads its values once must not show its loader for `isFetching`: a refresh takes the form away, with what was typed
(`SimpleShareEditForm` is the example). A `touch` that other pages need goes after the `await` of the write, not into `onSuccess`,
which is dropped when the component is gone.

**`'use no memo'`** is out of `useWebsiteQuery`, `useWebsiteStatsQuery` and `useRealtimeQuery`. The new helpers and
`useUserWebsitesQuery` have none. `next build --turbo` says whether React Compiler takes them (see the checks).

**Checks after U3:** type check 0 errors; `eslint src` clean; `biome lint .` as in the baseline (9 errors, 14 warnings,
8 infos); tests: 200 files, 1598 pass and 2 are expected failures (findings U-5 and U-7); `next build --turbo` succeeds, so
React Compiler takes the helpers and the ported hooks at `all_errors` with no `'use no memo'`; the smoke flows pass on the
dev server (18). In the browser, for the website flow: no warning of re-runes or torioki in the console; after the edit one
`GET /api/websites/{id}` (B3 saw a second one, aborted: U-15); after a create, an edit and a delete the list is asked for once each. Not run: the smoke flows on
the production build; `SessionDeleteButton` by hand (its flow is not in the smoke flows); whether a tab that is hidden
stops the interval.

## U4, batch 2 (done 2026-12-31)

**Not ported: `useTwoFactorStatusQuery` and `useTwoFactorUserStatusQuery`.** Both have `refetchOnWindowFocus: true`
and `refetchOnReconnect: true`, for which "U3: the pattern" says to stop and ask. torioki has `refetchOnFocus` for both
events; `useResource` does not pass it. The `invalidateQueries` of `['2fa-status']` and `['user-2fa-status']` stay.

**Where the pattern had no example**

| Hook | What it became | What did not fit |
| :--- | :--- | :--- |
| `useLoginQuery` (a POST as a query) | a `resource` with `method: 'POST'`, a body and a `cache` of its own, which makes torioki read it: one request for all who ask at once, nothing dropped. An effect puts the answer into the app store | `useResource` is for a GET. No place to run `setUser` when the answer comes: the effect takes it only when `loading` is over, so that a kept answer of an earlier user is not taken |
| `useShareTokenQuery` | `useResource('/share/{slug}')`, the effect as before | nothing |
| `useTwoFactorVerifyMutation` | an `action` with `baseURL` and `authorization` of the call | `ApiError` of the app has no `lockedUntil`: the hook reads it from the `ToriokiError` in `cause` |

- `TeamTwoFactorSettings` and `UserTwoFactorSettings` call `api.invalidate({ tags })` with `teams:{id}` and `user:{id}`,
  not with the first part of the old key: `teams` is also a `touch` key, which would ask for a deleted team again.
- `useUpdateAction` got `reset` (finding U-17) and `onError`.
- `'use no memo'` stays in `App`, `TeamsButton`, `UserButton`, `TeamMemberAddForm` and `LoginTwoFactorPage`: compiled,
  the build fails (a write to `window.location`, a `?.` or `??` in a `try`, a member expression as a default value).

## U4, batch 3 (done 2026-12-31): the report data of a website

The report hooks (by `useAnalyticsQuery`), stats, pageviews, metrics, revenue, event and session data, saved
definitions, cohorts, segments, annotations, weekly traffic, website values, the admin list of websites, the two
2FA status hooks (`useResource` got `refetchOnFocus`) and the writes of these pages are on torioki. No new finding
about the libraries.

**Left on TanStack Query**

- `usePerformanceChartQuery` and `usePerformanceMetricsQuery`: the page reads `isPlaceholderData`. torioki's query
  has `stale`, which `useResource` does not pass. They take their parameters from `useAnalyticsParameters`.
- `useEventStatsQuery` (`select`); `useGoogleAdsQuery`, `useSearchConsoleQuery`, `useAdsConnectionsQuery` and
  `GoogleAdsPage` (another server, with `httpGet`).
- The report options of `BoardComponentSelect` (one query of several GETs: no example in the pattern).
- The errors pages, and `ExportButton` (a bare `get` in a handler).
- Batch 4: events list, sessions, replays, realtime, and their writes (`SessionDeleteButton`).

**`'use no memo'`** is out of what was ported. With it gone, `next build` refused a `useMemo` in
`AnnotationEditForm` and in `useWebsiteListChartsQuery`; both were taken out.

**A difference:** the cohort and segment lists no longer send the query context of TanStack Query as parameters.

## U4, batch 4 (done 2026-12-31): events, sessions, replays, errors

The events list, the sessions (stats, one session, its data, activity and replays), the replays (list, one replay,
saved), the errors pages, `SessionDeleteButton`, the save and removal of a saved replay and the status change of an
error issue are on torioki. Realtime was ported in U3. No new finding about the libraries; U-15 was seen again.

**Left on TanStack Query:** `useEventStatsQuery` (`select`: "U3: the pattern" says to stop and ask). So
`SessionDeleteButton` still calls `queryClient.invalidateQueries`.

**The status change of an error issue** is a PATCH as an `action` with `invalidates: false`, followed by
`api.invalidate` of the tag `errors:{websiteId}`: what `invalidateQueries` of `['errors', websiteId]` named, with one
request for each address. `pending` lasts until the answers are back.

**Checked in the browser** (dev server, a website made for the check): the pages and dialogs above, with a session
delete, a replay save and removal and an issue status change, also one that fails.

## U4 batch 5: the last (done 2026-12-31)

On torioki: the two performance queries, event stats, subscription, the report options of `BoardComponentSelect`, `ExportButton`,
`SessionDeleteButton`, and Google Ads, Search Console and ad connections, through a second client for the Cloud app
(`src/lib/cloud.rune.ts`: no token, no headers of a share). Removed: `useApi`, `useUpdateQuery`, `useDeleteQuery`, `usePagedQuery`
(all were exports of `components/hooks`), the `QueryClientProvider` and `@tanstack/react-query`. The lock file still names it, as an
optional peer of `@re-runes/react`. `useResource` has two options more: `client` and `placeholder` (findings U-18 to U-20).

`'use no memo'` stays in `Performance`, `GoogleAdsReport` and `BoardComponentSelect`: `next build` refuses them without it.

**Left as it was:** `touch` and `useModified`. No hook on torioki reads `modified`, but `useModified` is exported and tested, so
removing it is its own change. `useCountryNames`, `useLanguageNames` and `useLocale` still use `httpGet` for the app's own files.

**Checked:** type check, tests (2 expected failures), `lint:runes`, `next build --turbo`, smoke flows (18). In a browser: performance
(the demo data has no values), events, links, replays, the return to the tab, the report options of a board; Google Ads and Search
Console on a Cloud build with the answers of Cloud and of the subscription mocked. `ExportButton` is shown by no page: a test only.
`SessionDeleteButton` was not opened in the browser.


## On the library builds of 2027-01-01

The overrides name `C:\work\builds\fixes-0101`. Every finding was run again: the table "Retest on the builds of 2027-01-01" of
`MIGRATION-FINDINGS.md`. Fixed: U-4, U-6, U-7, U-13, U-21, U-22, U-25, U-26, U-28, and U-23 and U-30 by the docs; U-12 partly. New:
U-35, which makes two tests expected failures.

**Out of the app:** the outcome that `useWrite` kept for each run (now `run(input, { throw: true })`), the `'use no memo'` of
`TeamMemberAddForm`, `PropertyFilterBar`, `PropertyFilterRecord` and `ErrorStats`, the `test.fails` of `Journey.test.tsx`. The peers
of the components package are pinned to 0.20.1. **Kept:** `src/lib/shown.ts`, the helper's timer and listeners, `invalidates: false`
(`migration/caching/REPORT.md`, last section).

**Checked:** type check, 206 test files (1748 pass, 7 expected failures), `lint:runes`, `next build --turbo`, `build:components`, the
18 smoke flows on the production build, `compare.mjs` against the production build of master. Not run: the smoke flows on the dev
server.
