# Findings: Umami on re-runes and torioki

U-1 to U-20 were found with `@re-runes/core` and `@re-runes/react` 0.19.0 and `torioki` 0.31.1 from npm; U-21 to U-23, and the
`keyed` part of U-11, with the local builds of the same version numbers (see "Versions"). Three kinds: **bug** (the
library does the wrong thing), **cannot replace** (the app needs what the library does not have), **rough** (it
works, but the code got worse, or the docs led the wrong way). U-26 to U-30 come from the attack runs B3 and B4 and from the fixes after them (local builds).
U-29 is of React Compiler, not of the libraries. Bugs that master has too are in the last section.

| Id | Kind | Library | Blocked | In short |
| :--- | :--- | :--- | :--- | :--- |
| U-1 | rough | torioki | no | One `baseURL` for a client; the app chooses the base by the path |
| U-2 | rough | torioki | no | `cache: 'no-cache'` of the client makes the `staleTime` of every call void |
| U-3 | rough | torioki | no (U3 has to check) | The query string is written in another way than the app's, and cannot be changed |
| U-4 | rough | torioki | no | A path as `baseURL` outside a browser fails with a bare `Invalid URL` |
| U-5 | rough | re-runes | no | A read by a computed key, and `ReactiveMap.get`, follow the whole object: every reader renders for any key |
| U-6 | bug | re-runes | no (5 functions left uncompiled) | A component that reaches a rune file has its other imports rewritten too, and React Compiler then refuses code it took before |
| U-7 | bug | re-runes | yes: 1 test fails | The same rewriting reads a CSS module with a symbol key, which Vitest's stand-in for CSS modules cannot take |
| U-8 | cannot replace | re-runes | no (the app store does not use `persisted`) | `persisted` always follows what another tab stores; it also writes late, and not at all for an equal value |
| U-9 | rough | re-runes | no | Shared state cannot be written while rendering, so a hook that stores its first value in render has no direct port |
| U-10 | rough | re-runes | no | Nothing takes a change back: where `produce` of immer changed all or nothing, a change that throws halfway stays half made |
| U-11 | cannot replace | re-runes, torioki | no (one helper works around it) | A resource of a component cannot follow a prop or a value of a hook: a `$derived` of a prop in its source keeps the first value, silently. `keyed` of the local build solves the core of it, but the helper stays as it is |
| U-12 | bug | torioki, re-runes | no | A bound `resource` has no `refetchInterval`, and its `refetch()` asks for nothing while the answer is fresh by the `staleTime` of the call. A timer that drops the answer instead aborts a slow request at each tick |
| U-13 | rough | torioki | no | `run` of an action never rejects, and gives `undefined` for a failure |
| U-14 | rough | torioki | no (a DELETE drops nothing) | A page that deletes what it shows asks for it again; a resource has no `stop()` |
| U-15 | rough | torioki | no (a POST drops nothing) | A write and then a drop of a tag: the second drop aborts what the first one asked for, and asks again |
| U-17 | cannot replace | torioki | no (the helper remembers the error that was put away) | An `action` has no `reset()`: its error stays until the next run |
| U-18 | rough | torioki | no (those hooks are a `query`) | A `resource` does not say whether what it shows is old, and `stale` of a `query` is more than `isPlaceholderData` was |
| U-19 | cannot replace | torioki | no (a listener of the hook) | `refetchOnFocus` asks only for a stale answer: no `refetchOnWindowFocus: 'always'` |
| U-20 | rough | torioki, re-runes | no | One `resource` or `query` is one call: a query that made several GETs becomes one per address |
| U-21 | bug | re-runes (local build) | no (not used) | `keyed`: a family that is not itself an exported constant (in an object, or given by a function) never loads in a component |
| U-22 | bug | torioki or re-runes (local build) | yes: `keyed` is not used in the helper | An answer that was dropped while nobody read it is given by the first render as settled: `loading` is `false`, then `true` |
| U-23 | rough | torioki, re-runes (local build) | no (not used) | A shared or `keyed` resource does not see `vary`: the answer for one header value is shown under another |
| U-24 | rough | re-runes | yes: the package pins the exact versions | A library built with the plugin imports `@re-runes/react/internal`; no page says how to publish one |
| U-25 | rough | torioki (local build) | no | `torioki` asks for `@re-runes/*` `>=0.20.0` as peers, the local builds are 0.19.0 |
| U-26 | bug | torioki | no (the helper keeps the outcome) | Two runs of one `action` at once: the failure of the first is lost, and `error` after `await run()` is of the other run |
| U-27 | cannot replace | torioki | no (listeners of the app) | One option for the focus of the tab and the return of the network, and no wait for the network (`networkMode`) |
| U-28 | bug | torioki | no (not used) | Several `query`s of one address with `refetchInterval` send two requests, one after the other, at each tick |
| U-29 | bug | none (React Compiler) | no (a named type) | `typeof write.run` as a type in a function named `run`: the compiled function is `undefined` in some renders |
| U-30 | rough | torioki (docs) | no | `re-runes.md` says that a `query` keeps two accounts apart; with the token in the client's `headers` it does not |

## Retest on the builds of 2027-01-01

`@re-runes/*` 0.20.1 and `torioki` 0.31.1 built again, from `C:\work\builds\fixes-0101`. Each finding was run with its smallest
input in Vitest (bare library, a `fetch` that counts), if the row does not say otherwise. The sections below still say what was
found and done with the builds before; this table says what holds now.

| Id | Now | What the run gave |
| :--- | :--- | :--- |
| U-1 | still there | `//other.test/x` goes to `/v1/other.test/x`. A function as `baseURL` is not refused: its source text is written into the path |
| U-2 | still there | 2 requests with `cache: 'no-cache'` of the client, 1 without |
| U-3 | still there | `GET /list?a=1&a=2&n=NaN` |
| U-4 | fixed | in Node: `torioki: the baseURL "/api" is no whole URL, and there is no page to resolve it against.` |
| U-5 | still there | `record[key]`: one more render for `record.b = 2` and for `record.c = 1`; `map.get('a')`: one more for `map.set('b', 2)`. The `test.fails` stays |
| U-6 | fixed | the `'use no memo'` of `TeamMemberAddForm`, `PropertyFilterBar`, `PropertyFilterRecord` and `ErrorStats` is out, and `next build --turbo` passes. A default in a destructuring was not tried again (`limits.md` says it is still refused) |
| U-7 | fixed | `Journey.test.tsx` passes; it is a plain `test` again |
| U-8 | still there | `getItem` right after the write: `null`; an equal value is not written. No option for other tabs (read from the types) |
| U-9 | still there | the write in render throws "this value is a read-only snapshot" |
| U-10 | still there | `user.id === 'b'` after the change that threw |
| U-11 | still there | one request, for `a`. The helper is a `useQuery`, which follows the render |
| U-12 | partly | `refetch()` of a fresh resource sends a request now (was none). A bound `resource` still has no `refetchInterval` (docs, no run). The helper keeps its timer: with the `refetchInterval` of `useQuery` the tests for a slow answer and for ten components pass, and F10 fails (3 requests, not 2: the query asks at once when the tab is shown again, master waited for the next tick) |
| U-13 | fixed | `run(input, { throw: true })` rejects with what the run threw; without it `run` gives `undefined` as before. `useWrite` uses it |
| U-14 | still there | `DELETE /things/1`, `GET /things/1` |
| U-15 | still there | `POST /a15`, `GET /a15`, `GET /a15`, the first GET aborted |
| U-16 | not run again | of React Compiler and the app; nothing changed |
| U-17 | still there | an action has `run`, `pending`, `error`; no `reset` |
| U-18 | still there | a bound resource has no `stale` (`'stale' in resource` is false; weak, the docs did not change) |
| U-19 | still there | `focus` and `visibilitychange` with a fresh answer: no request |
| U-20 | not run again | nothing to run; the docs did not change |
| U-21 | fixed | a family in an exported object, from a function, and as an export: all three load |
| U-22 | fixed | the renders are `#33 loading`, `#34` (were `#1`, `#1 loading`, `#2`). The docs disagree with the run: `re-runes.md` of torioki says "with a re-runes later than 0.20.1", and `limits.md` of re-runes 0.20.1 still lists the old renders as a limit |
| U-23 | fixed by the docs | the run is as before (1 request, the answer of `one` under `two`); `re-runes.md` now says that what an answer depends on belongs in the call |
| U-24 | still there | `build:components` passes, 226 import lines of `@re-runes/react/internal`, no page on publishing. The pins are 0.20.1 now |
| U-25 | fixed | the peers ask for `>=0.20.0`, the builds are 0.20.1 (manifests; no install of the built package) |
| U-26 | fixed | two runs at once with `{ throw: true }`: the first rejects, the second resolves. `error` is of the newest run, as documented |
| U-27 | still there | a failed resource and `online`: nothing is sent |
| U-28 | fixed | ten queries with one `refetchInterval`: 1, 2 and 3 requests after 0, 1 and 2 ticks. Two `refetch()` at once were not tried again |
| U-29 | not run again | of React Compiler; its version did not change |
| U-30 | fixed by the docs | the run is as before (1 request, the answer of A); `re-runes.md` says now that a credential of the client's own `headers` is not in the key |
| U-31 | still there | the bare query, a fresh answer, 0 requests: the renders are "the answer, loading", "nothing, loading", "the answer", so part 2 is reduced to the bare query now. `keepPrevious`: the render that brings the next address has the answer before (part 1), but after the new answer came there is one render with nothing. Part 4: the answer before stays beside the error |
| U-32 | still there | 2 requests, 1 aborted; R7 and R8 fail; `compare.mjs`, step 16: 12 against 15 |
| U-33 | still there | a second component beside an answer that is 6 minutes old: nothing in its first render, 1 request |
| U-34 | not run again | of React Compiler; `'use no memo'` stays in `useResource`. `scratchpad/r2/browser.mjs` on the production build gives what it gave |
| U-35 | fixed | re-runes of `fixes-0101b`: both tests pass again as `test` |

R19 and R20 are expected failures as before (the port asks in another way, and better).

## Versions

Since 2027-01-01 the overrides name the builds in `C:\work\builds\fixes-0101b` (first `fixes-0101`, which had U-35): `@re-runes/*` 0.20.1 and `torioki` 0.31.1 built again. With them: type check,
`lint:runes`, 206 test files (1748 pass, 7 expected failures), `next build --turbo`, `build:components`, and the 18 smoke flows on the production build.
What follows is of the builds before.

The branch ended on the local builds in `C:\work\builds` (2026-12-31): `@re-runes/core`, `react`, `transform`, `vue`, `angular` 0.19.0 and
`torioki` 0.31.1, by `overrides` in `pnpm-workspace.yaml`. The version numbers are the ones of npm, the contents are not. The lock file
names the tarballs, so an install works only on a machine that has them; to go back to npm, take the six lines out and install.
Nothing in the install asks for `transform`, `vue` or `angular`, so those three overrides have no effect. The app passes on it as on npm: type check,
`lint:runes`, 200 test files (1601 pass, 2 expected failures), `next build --turbo`, 18 smoke flows on the dev server and on the
production build. The expected failures of U-5 and U-7 still fail; whether U-6 is over was not tried.

No finding about re-runes in U1 (U-5 to U-10 are of U2): `withReRunes`, the ESLint plugin and the Vite plugin for Vitest worked as their
pages say.

## U-1: one `baseURL`, and an app that chooses the base by the path (rough)

- **Library:** torioki. **App file:** `src/lib/api.rune.ts` (`toAppRoute`), from `src/lib/api-url.ts`.
- **What happened:** `getApiUrl` sends `/auth/...` to the app itself (`{basePath}/api`) and every other path to
  `API_URL` when that is set. `baseURL` is a text or a `URL`, not a function of the call, and a path cannot leave
  it (`//other/x` is a path as any other). The only place that can move a call is an `onRequest` hook that gives
  another `Request`. That hook has to build the request again by hand, its body too: `new Request(url, request)`
  sends no body where `Request.body` is not there to read.
- **Smallest input:** `createClient({ baseURL: 'https://api.example.com/v1' })`, where `api.post('/auth/login',
  body)` must go to `/api/auth/login` of the page and `api('/websites')` to `https://api.example.com/v1/websites`.
- **Test:** `src/lib/api.rune.test.ts`, "with API_URL the routes of the app itself stay with the app" (passes with
  the hook).
- **Done:** worked around with `onRequest`, only when `API_URL` is set. What would make it plain: `baseURL` as a
  function of the path, or a documented way to give a call another address in a hook.

## U-2: `cache: 'no-cache'` of the client makes every `staleTime` void (rough)

- **Library:** torioki. **App file:** `src/lib/api.rune.ts` (`fetch` of the client), from `src/lib/fetch.ts`.
- **What happened:** the app gives `fetch` the option `cache: 'no-cache'` for every call (the browser's HTTP cache
  asks the server), and above that TanStack Query keeps an answer fresh for 60 s. In torioki the `cache` option is
  both: the string of `fetch` is also the mode of torioki's own cache. With `cache: 'no-cache'` (or
  `cache: { mode: 'no-cache' }`) on the client, a call with `cache: { staleTime: 60_000 }` still asks each time.
  A client with no `cache` gives `fetch` the mode `default`, so the option of today is lost.
- **Smallest input:** `const api = createClient({ baseURL, cache: 'no-cache' })`, then
  `await api('/a', { cache: { staleTime: 60_000 } })` twice: two requests. Without the client's `cache`: one.
- **Test:** none in the app's suite; seen with a script and a `fetch` that counts. The app's test
  `src/lib/api.rune.test.ts` checks that `fetch` gets `cache: 'no-cache'`.
- **Done:** worked around: the client has `fetch: (input, init) => fetch(input, { ...init, cache: 'no-cache' })`.
  What would make it plain: a way to say the mode of the browser's cache apart from torioki's.

## U-3: the query string is written in another way, and cannot be changed (rough)

- **Library:** torioki. **App file:** `src/lib/url.ts` (`getQueryString`), read by every `get` and `del` of
  `useApi`.
- **What happened:** nothing yet: U1 moved no call with such a value. For the same `query` the two write:

  | Value | The app (`URLSearchParams.append`) | torioki |
  | :--- | :--- | :--- |
  | `[1, 2]` | `a=1%2C2` | `a=1&a=2` |
  | `NaN` | left out | `n=NaN` |
  | `{ k: 1 }` | `o=%5Bobject+Object%5D` | the JSON |
  | a `Date` | its `toString()` | its ISO text |

  The routes that take a list read one value and split it at the commas (`src/app/api/links/charts/route.ts`).
  torioki has no option for how a query is written.
- **Smallest input:** `api('/list', { query: { a: [1, 2], n: Number.NaN } })` asks for `/list?a=1&a=2&n=NaN`.
- **Test:** none yet.
- **Done:** left. U3 has to look at each call that gives a list, a number that may be `NaN`, an object or a date,
  and write the value as text where it finds one (`ids.join(',')`, as `useWebsiteListChartsQuery` already does).
- **U3:** `useResource` does not give torioki a `query` at all: it writes the address with `buildPath` of the app, so
  every GET that goes through it has the query string of before. Test: `useResource.test.tsx`, "it asks for what
  get(path, params) of useApi asked for". A call written by hand with `query` still has the difference.

## U-4: a path as `baseURL` outside a browser fails with a bare `Invalid URL` (rough)

- **Library:** torioki. **App file:** `src/lib/api.rune.ts`.
- **What happened:** the client is made with `baseURL: '/api'` when its module is evaluated, on the server too
  (Client Components are rendered there). Making it is fine. A call with it outside a browser rejects with
  `Invalid URL`: the message names neither torioki, nor the `baseURL`, nor the address.
- **Smallest input:** in Node, `await createClient({ baseURL: '/api' })('/x')`.
- **Test:** none.
- **Done:** left: the app makes no call with this client on the server (see `MIGRATION.md`, U1).

## U-5: a read by a computed key follows the whole object (rough)

- **Library:** re-runes. **App file:** `src/store/modified.rune.ts`, read by `useModified` (about 60 hooks).
- **What happened:** `useModified(key)` read one key of the store through a selector, so a `touch('teams')` rendered
  only the readers of `teams`. With `export const modified = $state<Record<string, number>>({})` and
  `modified[key]` in the hook, every reader renders again for a change of any key. Measured with hooks that count
  their renders: `record.a` (the key written in the code): 0 renders when `record.b` changes or `record.c` is added;
  `const key = 'a'; record[key]`: 1 render for each; `new ReactiveMap()` with `map.get('a')`: 1 render when another
  key is set or added. `limits.md` ("Rendering") says a component follows the keys it reads, and does not say that
  a computed key or a reactive `Map` counts as the whole object.
- **Smallest input:** `export const record = $state<Record<string, number>>({ a: 1, b: 1 })`; a hook
  `function useKey(key: string) { return record[key]; }`; `useKey('a')` renders again after `record.b = 2`.
- **Test:** `src/components/hooks/useModified.test.ts`, "a reader of one key does not render for another key",
  kept as `test.fails`: it says what the app had, and will report when it has it again.
- **Done:** left as it is. The values are right; each touch costs one more render of every component that reads
  any key. No other way was tried in the app (a state of its own for each key would be a workaround).

## U-6: other imports of a file are rewritten too, and React Compiler refuses the result (bug)

- **Library:** re-runes (with React Compiler at `panicThreshold: 'all_errors'`). **App files:**
  `src/app/(main)/teams/TeamMemberAddForm.tsx`, `src/components/property-data/PropertyFilterBar.tsx`,
  `src/components/property-data/PropertyFilterRecord.tsx`, `src/app/(main)/websites/[websiteId]/errors/ErrorShared.tsx`
  (`ErrorStats`), `src/components/hooks/useApi.ts`, and `src/app/(main)/UpdateNotice.tsx`.
- **What happened:** U2 made the barrel `src/components/hooks/index.ts` reach rune files (`useModified`,
  `useGlobalState`, `useLocale` and others read the stores). Four files that U2 did not touch, and that the
  compiler took after U1, then failed the build. The errors name imports that are constants, not state:
  - `case ROLES.teamManager:` in a `switch`: "Expression type `MemberExpression` cannot be safely reordered"
    (3 in `TeamMemberAddForm`, 12 for `case OPERATORS.equals:` and the like in `PropertyFilterRecord`).
  - `useMemo(..., [data.series, startAt, endAt, t])` that uses `CHART_COLORS`: "CannotPreserveMemoization ... The
    inferred dependency was `_CHART_COLORS`". The same in `UpdateNotice` for `useCallback(..., [latest])` that
    uses `VERSION_CHECK`: "The inferred dependency was `_VERSION_CHECK`".
  - `{ [SHARE_TOKEN_HEADER]: shareToken }` in `useApi`: "Expected Identifier, got CallExpression key in
    ObjectExpression".
  So an import from `@/lib/constants` is treated as possible state in a file that also reaches a rune file. The
  line numbers of these errors are of the rewritten code (`PropertyFilterRecord`: "260:260" for cases at lines
  111 to 133), which made the function hard to find. Whether `@/lib/constants` reaches a rune file by some path
  was not looked into; it holds only constants.
- **Smallest input** (reduced after U2): `s.rune.ts` with `export let n = $state(0);`; a plain `hook.ts` that
  imports it and returns `n` from `useN()`; `constants.ts` with `export const ROLES = { a: 'a' };`; and a
  component that calls `useN()` and does `switch (x) { case ROLES.a: return <div className={styles.a}>{n}</div>; }`.
  The `@re-runes/react/vite` transform writes `useModuleRune($$scope, ROLES, ["a"])` and the same for `styles`
  (which is U-7). When `hook.ts` does not import the rune file, nothing is rewritten. Sent to the coordinator.
- **Test:** none; `next build --turbo` shows it when the `'use no memo'` of these functions is taken out.
- **Done:** worked around, as U1 did for the functions the compiler refused: `'use no memo'` in
  `TeamMemberAddForm`, `PropertyFilterBar`, `PropertyFilterRecord` and `ErrorStats` (they ran compiled after U1, and
  do not now); `useApi` keeps the directive it had. In `UpdateNotice` the `useCallback` became a plain function,
  which `ai-rules.md` (rule 14) asks for anyway.

## U-7: a CSS module is read as possible state, and Vitest's stand-in for it throws (bug)

- **Library:** re-runes. **App file:** `src/app/(main)/websites/[websiteId]/(reports)/journeys/Journey.tsx`
  (`import styles from './Journey.module.css'`, and hooks from the barrel).
- **What happened:** `Journey.test.tsx` passed after U1 and fails after U2, in a file U2 did not touch:
  `TypeError: Cannot convert a Symbol value to a string`, at `Object.get Journey.module.css` from `metaOf`
  (`@re-runes/core/src/meta.ts:40`) from `unview`, `checkHeld` (`proxy.ts:1199`) and `useModuleRune`
  (`@re-runes/react/src/react/runes.ts:660`), called in `Journey`. The import of the CSS module is passed to
  `useModuleRune`, which asks it for a symbol key; Vitest gives a `Proxy` for a CSS module that it does not
  process, and that `Proxy` takes only text keys. In the browser and in the build a CSS module is a plain object,
  and the smoke flows pass.
- **Smallest input:** a component in a file that imports a hook reaching a rune file and `styles` from a
  `.module.css`, rendered in Vitest with jsdom.
- **Test:** `src/app/(main)/websites/[websiteId]/(reports)/journeys/Journey.test.tsx`, "sorts nodes in each step
  column ...": fails.
- **Done:** not worked around. Since U3 the test is `test.fails`, with a comment that names this finding, so the
  suite is green and reports when the failure is over.

## U-8: `persisted` always follows other tabs, and writes late (cannot replace)

- **Library:** re-runes. **App files:** `src/store/app.rune.ts` (not used there), `src/store/dashboard.rune.ts` (used).
- **What happened:** the settings of the app store (locale, timezone, time format, date range) were first made
  with `persisted`, one for each key of before. What the app had stored was read as it is (JSON of a text), and
  the login page hydrated with no warning. Then the smoke flow "two tabs: each keeps its own state until it is
  loaded again" failed: the second tab turned French when the first one chose French. `persisted` "updates when
  another tab writes" the key, and has no option to turn that off (its options are `storage`, `serialize`,
  `deserialize`, `version`, `migrate`). The app of today takes a setting on the next load of a tab, and the flow
  pins that. So the app store reads the keys with `getItem` when it loads, as the zustand store did, and is plain
  `$state`. That gives up what `persisted` does for hydration (the default while hydrating, the stored value
  after); the app did not have it before either.
  Two more things differ from a store that is written with `setItem` by hand, seen in the tests:
  1. The write comes after the code that made the change. `saveDashboard(...)` and then
     `localStorage.getItem('umami.dashboard')` in the same turn reads the old text. The test of that store had to
     wait before it reads; there is no function to write now.
  2. A value equal to the one of now is not written. The app writes also then (`saveLocale` of the locale that is
     already shown stores it).
  `deserialize` was enough to lay a stored part over the defaults (the dashboard).
- **Smallest input:** two tabs with `export const locale = persisted('umami.locale', 'en-US')` shown by a
  component; `locale.current = 'fr-FR'` in one changes the other. Wanted: `persisted(key, initial, { tabs: false })`
  or the like. For the writes: `const p = persisted('k', 'a'); p.current = 'b'; localStorage.getItem('k')` is `null`
  until the turn ends.
- **Test:** the smoke flow "two tabs" (`migration/smoke/smoke.spec.ts`); `src/store/app.rune.test.ts`, "what another
  tab stores is not taken until the next load"; `src/store/dashboard.rune.test.ts` for the late write.
- **Done:** `persisted` is not used for the app store. It stays in the dashboard store, which no component reads.

## U-9: no write of shared state while rendering (rough)

- **Library:** re-runes. **App file:** `src/components/hooks/useGlobalState.ts`.
- **What happened:** `useGlobalState(key, first)` stored `first` in the store while it rendered, when the key had no
  value. `ai-rules.md` (rule 15) says such a write throws in development, and on the server always. The hook now
  gives `first` back for that render and stores it in an effect.
- **Smallest input:** a hook that does `if (state[key] === undefined) state[key] = first` while rendering.
- **Test:** `src/components/hooks/useGlobalState.test.ts`.
- **Done:** written another way, with the same values for every reader after the first render is shown.

## U-10: nothing takes a change back (rough)

- **Library:** re-runes. **App files:** `src/app/(main)/boards/[boardId]/BoardEditRow.tsx`, `BoardEditBody.tsx`.
- **What happened:** `produce(board.parameters, draft => ...)` of immer gave a new value or, when the function threw,
  none. The same function run on the state changes it step by step. `handleAddColumn` has such a path: with no
  row of that id it sets `draft.rows[-1]` and then throws on `row.columns`; with immer nothing changed, now the
  first write stays. The row comes from what is shown, so the path is not reached by a user. `batch` groups the
  effects of several writes; nothing found in the docs undoes them.
- **Smallest input:** `try { user.id = 'b'; user.rows[5].n = 2; } catch {}` leaves `user.id === 'b'`.
- **Test:** none.
- **Done:** left; the functions are the ones of before, run on the state.

## U-11: a resource of a component cannot follow a prop or a value of a hook (cannot replace)

- **Library:** re-runes (`useFactory`, `$derived`), with the bound `resource` of torioki. **App file:**
  `src/components/hooks/useResource.ts`; it is under every data hook.
- **What happened:** the data hooks of the app get what they ask for from props and from hooks of Next and of the
  app (`websiteId`, the date range, the filters and the page of the URL). A source follows state.
  1. `const call = $derived(id ? { url: \`/things/${id}\` } : null)` in a hook, and
     `useFactory(() => resource(() => call))`: the component renders with another `id`, and the resource goes on
     showing the first one. No request, no warning. The same for `when: () => on` with `const on = $derived(enabled)`.
  2. A write to `$state` of the component while it renders (`source.call = next`) throws "this value is a read-only snapshot".
  3. The docs (`use-factory.md`, "The function runs once"; `re-runes.md` of torioki, "Where to make a query") say: give the
     component a `key`, or keep the value in `$state`. A custom hook cannot give its caller a `key`.
- **Smallest input:** `function useThing(id: string) { const call = $derived({ url: \`/things/${id}\` }); const thing =
  useFactory(() => resource(() => call)); return thing.current; }`, rendered with `id="a"` and then `id="b"`: one request, for `a`.
- **Test:** `useResource.test.tsx`, "other values ask for the other address, nothing of the one before is shown under them ..."
  (passes with the helper). The three cases above were measured with a test that was not kept.
- **Done:** worked around in the one helper. `useResource` keeps the call in `$state` and writes it in `$effect.pre`, so the
  resource hears of new values one render late. In that render the helper gives no data (or the data before, with
  `keepPrevious`) and `isFetching`. The cost: one more render for each change, and `isFetching` is `true` for at least
  one render also when the answer is fresh, where TanStack Query gave the data at once; whether a spinner is painted for
  that render was not measured. What would make it plain: a hook of the binding that takes the call as a value of the
  render, as `useQuery(api, source, options)` of `torioki/react` does (it was not used: the step asks for the bound `resource`),
  or deps for `useFactory`.
- **Superseded by the caching fixes:** the helper is a `useQuery` of `torioki/react` now, which is what this finding asked for. The render
  "behind" is gone; what that query leaves open is U-31, U-32 and U-33.
- **`keyed` (local build), tried and not kept.** A trial of the helper asked `resourceOf.of({ url, share, staleTime, tags, refetchOnFocus })`
  in the render, with `resourceOf = keyed(key => resource(() => call(key), { staleTime, refetchOnFocus }))` in a rune file. It was run
  beside the helper of now, and it passed all tests of `useResource.test.tsx`, with the same number of requests in them.
  - **Solved:** the resource follows the props in the same render. No `$state`, no `$effect.pre`, no render "behind". A fresh answer is there
    in the first render, for a new address and for a component that comes later (the helper of now gives one or two renders of loading).
    "Is this the answer before" is known without a `query` (U-18). The option `staleTime` is needed on the resource too; without it a
    fresh answer has `loading` for a render.
  - **Not solved, so the helper would do it by hand:** `keepPrevious` does nothing across keys (documented), so the last answer is kept in
    `useState`. `enabled` is of a component and the resource is of all its readers, so a component that is not enabled must not read, and
    needs the kept answer and the kept error. Each client (`resource`, `cloudResource`) needs an exported family of its own (U-21).
  - **Why it was not kept:** what a write made old while no component showed it is shown again as a settled answer until the new one
    comes (U-22): after a delete or an edit, the list that is opened next would show the old row, where the helper shows loading. And the share
    token has to be in the key (U-23), which makes a component that is mounted when the token arrives ask again: 2 requests instead of 1 for
    a component that does what `useShareTokenQuery` does. Both change what the hooks do now. With U-22 and U-23 solved, `keyed` would be the
    better way.

## U-12: no `refetchInterval` for a resource, and `refetch()` asks for nothing while the answer is fresh (bug)

- **Library:** torioki (the bound `resource`), re-runes. **App file:** `useResource.ts`, for `useRealtimeQuery`.
- **What happened:** `refetchInterval` is an option of `query`, not of `resource` (`resource.md`: "a timer in an `$effect` that
  calls `refetch()`"). With that timer and `cache: { staleTime: 60_000 }` in the call, as `re-runes.md` of torioki asks for,
  `refetch()` sent nothing: 1 request in 2 s with a timer of 50 ms. `resource.md` says of `refetch()`: "Fetches again for the
  source as it is now". Measured through the helper, not reduced to a script.
- **Smallest input:** `const r = resource(() => ({ url: '/a', cache: { staleTime: 60_000 } }))`, read by a component, then `r.refetch()`.
- **Test:** `useResource.test.tsx`, "refetchInterval asks again by itself, also while the answer is fresh" (it failed with `refetch()`).
- **Done:** worked around: a timer calls `api.invalidate({ exact: path })`, and every resource that shows the answer asks
  again. It does not ask while the tab is hidden, as TanStack Query did not. `useResource` gives no `refetch`.
- **Corrected after B3 (findings 1 and 4).** This said "with one request", which held for one component and a fast server only. A drop
  aborts the request that is under way and sends it again, so
  - an answer slower than the interval was never shown (12 s against 10 s: nothing in 54 s, a request aborted at each tick);
  - ten components, each with its timer, sent ten requests at each tick, nine of them aborted.
  Now the wait begins when the last request has ended, a tick does nothing while a request runs, and of several components the first one
  drops for all. The library has no plain way to say "ask again unless you are asking": `refetch()` does nothing for a fresh answer, a drop
  aborts, and the `refetchInterval` of `query` has U-28.
- **Tests:** "an answer slower than the refetchInterval is shown ...", "ten components with one refetchInterval ..." (both failed before).
  In the browser: `migration/attacks/b3/slow-interval.mjs`, `board.mjs`.

## U-13: `run` of an action never rejects (rough)

- **Library:** torioki. **App files:** `useUpdateAction.ts`, `useDeleteAction.ts`.
- **What happened:** the forms do `const website = await mutateAsync(data); await onSave?.(website)`: a failure must stop them.
  `run` resolves with `undefined` for a failure and keeps it in `error`, and `undefined` is also what a write with an empty
  answer gives. An action has one input and is made once, so the path and the parameters of the render go in with it.
- **Smallest input:** `const save = action(() => api.post('/fails', {})); await save.run()` gives `undefined`.
- **Test:** `useResource.test.tsx`, "a failed write rejects with the error of the API ...".
- **Done:** the helpers read `error` after `run` and threw it, which is wrong for two runs at once (U-26); now `useWrite.ts` keeps the outcome of
  each run. What would make it plain: `run` that says how it ended, as the one of a stream does.

## U-14: a page that deletes what it shows asks for it again (rough)

- **Library:** torioki. **App files:** `useDeleteAction.ts`, `WebsiteDeleteForm.tsx`, `WebsiteProvider.tsx`.
- **What happened:** in the browser, with `api.delete('/websites/{id}')`: `DELETE /api/websites/{id}`, then `GET /api/websites/{id}`
  from the provider of the page, before the app leaves the page. The app did not ask that before. `invalidation.md` names the case and
  says to call `stop()` of the query first; a resource has no `stop()`, and the form does not hold the resource of the provider.
- **Smallest input:** a component that shows `resource(() => '/things/1')` and calls `api.delete('/things/1')`.
- **Test:** `useResource.test.tsx`, "a DELETE drops nothing by itself ...".
- **Done:** `useDeleteAction` sends `invalidates: false`, and `touch` says what is old, as before. Since B3 a POST does the same (U-15).

## U-15: a POST followed by `touch` can ask for the same address twice (rough)

- **Library:** torioki. **App files:** `useUpdateAction.ts`, `modified.rune.ts`, the share and link forms.
- **What happened:** U4 batch 1, in the browser on the dev server. After `POST /api/links/{id}/shares` and `touch('shares')`,
  `GET /api/links/{id}/shares` is sent twice, about 10 ms apart: the drop of the write asks, and the drop of the tag asks again.
  The same for pixels, for `GET /api/share/id/{id}` after its POST, and after a link edit for `GET /api/links` and
  `GET /api/links/{id}`. U3 saw one request for a website ("U3: the pattern"), so it is not always so. U4 batch 4: after saving or removing a
  saved replay, `GET .../replays/saved/{replayId}` and the list that is shown are each sent twice.
- **Why** (B3, finding 5): the write drops its path and the resource asks; the drop of the tag comes while that request runs, aborts it and
  asks again. A write also drops what is below its path, such as `/websites/{id}/shares`, which the app did not ask for again.
- **Smallest input:** a component that shows `/a` with the tag `t`; `await api.post('/a', {})`, and `api.invalidate({ tags: ['t'] })` once the
  request of the first drop has left. In the same task it is one request. Seen in the browser (`migration/attacks/b3/fresh.mjs`), not reduced to a script.
- **Test:** `useResource.test.tsx`, "a write drops nothing by itself: one touch after it is one request" (failed before).
- **Done:** `useUpdateAction` sends `invalidates: false`, as `useDeleteAction` does. Every `touch` and `invalidateQueries` of master is still
  there (compared by script over the changed files), so what is asked for after a write is what master asked for. A bare `api.post` keeps the rule of torioki.

## U-16: React Compiler reads `share.parameters` in the render when `'use no memo'` goes (app, rough)

- **Library:** none (React Compiler). **App files:** `SimpleShareEditForm.tsx`.
- **What happened:** the handler reads `share.slug` and `share.parameters`; compiled, those are read in the render to see
  whether the handler changed, also while `share` is `undefined`: `TypeError` when the dialog opens. Type check, tests, build
  and smoke flows passed with it. A form ported from `useEffect` with `useState` needs a look in the browser.
- **Test:** none.
- **Done:** `share?.slug`, `share?.parameters`.

## U-17: an `action` has no `reset()` (cannot replace)

- **Library:** torioki. **App files:** `useUpdateAction.ts`, `TwoFactorDisableModal.tsx`.
- **What happened:** U4 batch 2. `reset()` of a mutation of TanStack Query clears its error; the dialog that turns
  two-factor off calls it when the code is typed again. `Action` has `run`, `pending` and `error` only (a `stream` has
  `reset`). The error stays until the next run.
- **Smallest input:** `action(api, ...)` whose run failed: there is no call that empties `error`.
- **Test:** none. Checked in the browser, with the answer of the API mocked: the error goes when the code changes.
- **Done:** `useUpdateAction` gives a `reset` that keeps the error that was put away, and gives `null` for it.

## U-18: a `resource` does not say that what it shows is old (rough)

- **Library:** torioki. **App files:** `useResource.ts`, `usePerformanceChartQuery.ts`, `usePerformanceMetricsQuery.ts`.
- **What happened:** U4 batch 5. The performance page reads `isPlaceholderData`, to name the chart after the metric whose data is shown.
  The bound `resource` has no `stale`; `query` has one, so `useResource` makes a `query` for `placeholder: true`. `stale` is true
  for three things: the source before (`keepPrevious`), an answer older than its `staleTime`, and a dropped path. The helper counts it
  only while a request runs. By the docs, an old answer of the new address that is shown while it is asked again would still count,
  where `isPlaceholderData` was false; this was not reproduced. In a render before the source is updated (U-11) it counts too.
- **Smallest input:** `resource(() => ({ url: page }), { keepPrevious: true })`: no field says that `current` is of the page before.
- **Test:** `useResource.test.tsx`, "placeholder says that what is shown is the answer of the address before".

## U-19: no refetch of a fresh answer when the tab is shown again (cannot replace)

- **Library:** torioki. **App file:** `useSubscription.ts`.
- **What happened:** U4 batch 5. The hook had `refetchOnMount: false` with `refetchOnWindowFocus: 'always'`: a cached plan is reused
  when a page mounts, and returning to the tab asks again. torioki has one `staleTime` for both: `refetchOnFocus` asks "if stale".
- **Smallest input:** `resource(() => ({ url: '/a', cache: { staleTime: 300_000 } }), { refetchOnFocus: true })`: a return to the tab
  within 5 minutes sends nothing.
- **Test:** `useResource.test.tsx`, "the subscription is asked again when the tab is shown, though the answer is fresh".
- **Changed by the caching fixes:** the `staleTime` of 5 minutes asked again for a component that came after 5 minutes (F4b). torioki has no
  `refetchOnMount`. `useResource` has the option now: a `staleTime` of 23 days (nothing is kept for longer than 24), and a drop when a
  component comes to an answer that nothing has shown for 5 minutes. The focus is as below.
- **Done:** `staleTime` of 5 minutes (the `gcTime` it had), and the hook listens to `visibilitychange` and calls
  `api.invalidate({ exact })`. Two readers on a page give one request. torioki's own also asks when the network returns; this does not.

## U-20: several GETs in one query (rough)

- **Library:** torioki, re-runes. **App file:** `BoardComponentSelect.tsx`.
- **What happened:** U4 batch 5. One query ran `Promise.all` over the report types of a board component. A bound `resource` takes one
  call and no fetcher, and the number of resources of a component is fixed. The unbound `resource` with a fetcher takes several, but
  does not hear a write ("With a fetcher of your own", `re-runes.md`), so it was not used.
- **Smallest input:** `useQuery({ queryFn: () => Promise.all(types.map(type => get(`/${type}s`))) })`.
- **Done:** one `useResource` for goals and one for funnels, the two types the registry has. A third type needs a third line.

## Also seen in U4 batch 5

- **U-6 again, and only `next` sees it.** A default in a destructuring that is an import (`{ client = resource }`,
  `{ data = DEFAULT_SUBSCRIPTION }`) is rewritten to a call, and React Compiler refuses it: "Expression type `CallExpression` cannot
  be safely reordered". The dev server answered 500 on every page while type check and tests passed. Written as `??` after.
- **U-12** holds for `refetch()`; `query` has the `refetchInterval` that `resource` lacks.
- **U-14:** `query` has the `stop()` that the finding asks for; the app's hooks are resources, which have none.

## U-21: a family of `keyed` that is not itself an exported constant never loads (bug)

- **Library:** re-runes, local build. **App file:** none; seen in the trial of U-11, which had one family for each client in a `Map`.
- **What happened:** the component shows `loading` for ever: no request, no error and no warning. A plain `resource` in the same places loads.
  At the top level of a file that is no rune file `keyed` throws a clear error; a family made inside a function gets past it.
- **Smallest input:** in a rune file `export const families = { user: keyed((id: string) => resource(async () => ({ id }))) }`; in a component
  `const r = families.user.of(id); return <b>{r.current ? 'data' : r.loading ? 'loading' : 'none'}</b>`. The same for
  `export const familyOf = () => userOf` with `familyOf().of(id)`. `export const userOf = keyed(...)` with `userOf.of(id)` loads.
- **Test:** none kept. Measured in Vitest with the Vite plugin; not tried with `withReRunes` of Next.

## U-22: an answer dropped while nobody read it is first given as settled (bug)

- **Library:** the bound `resource` of torioki on re-runes, local build. Not of `keyed`: a single shared resource does the same. Not tried with npm's.
- **What happened:** `loading` "is what the first reader will see" (`resource.md`). The resource hears of a drop only when it is read again, so the
  first render has the old answer with `loading: false`; the next has `loading: true`, then comes the new answer. A component cannot tell
  that answer from a fresh one. Without the option `staleTime` `loading` is `true` at once, but then also for a fresh answer.
- **Smallest input:** `export const thing = resource(() => ({ url: '/thing', cache: { staleTime: 60_000 } }), { staleTime: 60_000 })`; show it,
  unmount it, `await api.invalidate('/thing')`, show it again: the renders are `#1`, `#1 loading`, `#2`.
- **Test:** none kept.

## U-23: a shared resource does not see `vary` (rough)

- **Library:** torioki with re-runes, local build. **App file:** `src/lib/api.rune.ts` (`vary: [SHARE_TOKEN_HEADER]`).
- **What happened:** torioki keeps an answer for each value of a header in `vary`; the resource above it keeps its answers by the call only. A
  `keyed` resource read with one share token, and read again with another, shows the first answer and asks for nothing. The helper of now makes a
  resource for each component, so a new component asks torioki and gets the right one.
- **Smallest input:** a client with `cache: { vary: ['x-share'] }`; a `keyed` resource with `staleTime` read with `x-share: one`, unmounted, and read
  with `x-share: two`: 1 request, the answer of `one`.
- **Test:** none kept. What would make it plain: the binding compares the values of `vary` too, or the docs say that they belong in the key.

## `pages()` of the local build

No use in this app: no hook asks for more of a list (no `useInfiniteQuery`, `fetchNextPage` or "load more" in `src`); every list has numbered pages in the
URL, where one page takes the place of another. Nothing was added.

## U-24: a published library of rune files (rough)

- **Library:** re-runes. **App file:** `tsup.config.js` (`build:components`).
- **What happens:** plugins leave `node_modules` alone, so a package has to ship compiled. With `@re-runes/react/esbuild` in `esbuildPlugins` it does,
  and it works. The result imports `@re-runes/react/internal` (225 import lines). The docs list that entry's names and say nothing about building a
  package: which versions of re-runes compiled code works with is not said, and the plugin pages speak of apps.
- **Done here:** `peerDependencies` with exact versions (`package.components.json` and the list in `scripts/bump-components.js`, which is the one
  that reaches `dist/package.json`).
- **What would make it plain:** a page on publishing a library, with the peer range that compiled output supports.

## U-25: the peer range of torioki does not take the local re-runes (rough)

- **Library:** torioki (local build). Its `peerDependencies` ask for `@re-runes/core`, `react` >= 0.20.0; the builds beside it are numbered 0.19.0.
  A consumer of the components package who installs both gets a peer warning (an error under strict peers). Read from the manifests; no install
  of the built package was run.

## U-26: two runs of one `action` at once get each other's outcome (bug)

- **Library:** torioki (`createAction`, `dist/reactive.js`). **App files:** `useWrite.ts`, under `useUpdateAction.ts`, `useDeleteAction.ts` and
  `useTwoFactorVerifyMutation.ts`. Found by B3 (finding 3).
- **What happened:** `error` is of the run that was started last, and a run that fails after a newer one was started gives `undefined` and
  leaves no trace. The helpers read `error` after `await run()`, so a first write that failed was given as a success, and one that succeeded
  as a failure. In Admin > Security, with the switch pressed twice, the server required two-factor for all and the switch went on showing "off".
  U-13 says only that `run` never rejects.
- **Smallest input:** `const w = action(api, f); const a = w.run(1); w.run(2)`: there is no way to learn that `a` failed.
- **Test:** `useResource.test.tsx`, "two writes at once each get their own outcome" (two cases, both failed before). `migration/attacks/b3/overlap.mjs`
  (the library alone) and `overlap-ui.mjs`.
- **Done:** worked around: the function given to `action` puts the outcome into the input of its own run, and `mutateAsync` reads it there. `error`
  and `isPending` that a form shows are those of the `action`: the error is of the newest write, as with TanStack Query.

## U-27: one option for the focus of the tab and for the return of the network (cannot replace)

- **Library:** torioki (`watchReturn`, `dist/reactive.js`; `refetchOnFocus` of `resource` and `query`). **App files:** `useResource.ts`,
  `src/lib/online.ts`. Found by B3 (finding 2).
- **What happened:** the QueryClient of master turned off `refetchOnWindowFocus` only. `refetchOnReconnect` and `networkMode: 'online'` were on by
  default: a request without a connection waited, and what had failed or was stale was asked for again when the connection was back.
  `refetchOnFocus` is for both events, so with it off a page that lost its connection stayed empty, and with it on each return to the tab
  would ask. Nothing makes a request wait for the connection.
- **Smallest input:** `resource(() => '/a')` whose request fails, then `window.dispatchEvent(new Event('online'))`: nothing is sent.
- **Tests:** `useResource.test.tsx`: "a request that failed is sent again when the connection is back, and not when the tab is shown", "the connection is
  back: a stale answer ...", "without a connection a request waits, also a write ..." (all failed before). `migration/attacks/b3/offline.mjs`.
- **Done:** by the app. `useResource` listens to `online` and asks again for what failed or is stale. The `fetch` of both clients holds a GET between
  `offline` and `online`, and `useWrite` holds a write, as TanStack Query did (also without a look at `navigator.onLine`).
- **What still differs:** while a request waits, `isFetching` (and `isLoading` with no data) is `true`, where a paused query gave `false`: a panel shows
  its spinner in place of "no data". The bare `api.get` of `ExportButton` waits too. The sign-in check of `useLoginQuery`, a POST as a `resource`, does
  neither; it runs when the app is loaded, so a connection is there.
- **What would make it plain:** `refetchOnReconnect` apart from `refetchOnFocus`.

## U-28: several queries with one `refetchInterval` ask twice at each tick (bug)

- **Library:** torioki (`query`; `dist/fetch.js`, "A request that ran before a `reload` was asked for ..."). **App file:** none; seen while U-12 was
  corrected: `refetchInterval` of `query` waits from the last answer, which is right for a slow server.
- **What happened:** ten components, each with a `query` of one address and `refetchInterval: 300`, an answer of 30 ms: one request at first, then at
  the tick two, one after the other. Each timer asks with `reload`. The first sends; the others do not share a request that ran before
  they asked, wait for its end, and send one more. TanStack Query sends one.
- **Smallest input:** not reduced below ten components.
- **Test:** none kept: "ten components with one refetchInterval ..." failed with 3 requests in place of 2 when the helper made such a `query`.
- **Done:** not used. The helper has its own timer (U-12).
- **Also `refetch()`:** with the helper on `useQuery`, two components of one address that each call `refetch()` when the connection is back
  sent two requests (F5: 3 in place of 2). The helper lets the first one ask for all.

## U-29: a type that names the function it is in breaks the compiled function (bug, React Compiler)

- **Library:** none: `babel-plugin-react-compiler` alone, on the source without re-runes, writes the same. **App file:** `useWrite.ts`.
- **What happened:** the first version of the helper for U-26 had `const job: Parameters<typeof write.run>[0] = { input }` in `async function run(input)`.
  The compiler takes the `run` of the type for the function itself and writes `let run; if (changed) { async function run() {...} }`, so `run` is
  `undefined` in each render where its values changed. "write.run is not a function" at the second press. Type check, ESLint and all unit tests passed
  (Vitest does not run the compiler); only the browser showed it.
- **Smallest input:** `function useX(send) { const write = useMade(send); async function run(input) { const job: Parameters<typeof write.run>[0] = { input };
  await write.run(job); } return { run }; }`. With `typeof write.other` it is right.
- **Test:** none in Vitest; `migration/attacks/b3/overlap-ui.mjs` fails with it.
- **Done:** a named type.

## U-30: the docs say that a `query` keeps two accounts apart (rough)

- **Library:** torioki, `docs/re-runes.md`, "resource or query": "Two accounts in one tab: kept apart by the key of the cache", "A query needs none of it".
  Found by B4 (B4-3). `docs/cache.md` says that the credentials of the client itself are one account, so the two pages disagree.
- **What happened:** with the token in `headers` of `createClient`, a `query` read as A and then as B gives the answer of A, also from a new `query`: 1 request.
  A `resource` does the same. With `vary: ['authorization']` or `scope: () => token` both give the answer of B (2 requests).
- **Smallest input:** `createClient({ headers: () => ({ authorization: token }) })`, a `query` of `/a`, and another `token` before the second read.
- **Test:** `migration/attacks/b4/lib-query-account.mjs`, `lib-account.mjs`.
- **Done:** nothing in the app: it is the state of master too (B4-2 below).

## U-31: `useQuery` of `torioki/react`: a render with nothing, and `loading` for a fresh answer (rough)

- **Library:** torioki 0.31.1, `torioki/react`. **App file:** `src/components/hooks/useResource.ts`. Found by the caching fixes.
- **What happened:** the helper went over to `useQuery`, as U-11 asked for: the call is a value of the render, and a known answer is in the
  first one. Three things were left, all seen through the helper with the tests of `caching.reads.test.tsx`:
  1. With `keepPrevious` the render that brings another address has no data: R16 gave `- 1 - 2` in place of `- 1 2`.
  2. A component that comes to a fresh answer showed it, then nothing, then it again: R3b gave `1 - 1`. A bare
     `useQuery(api, url, { staleTime: 60_000, tags })` in the same test gave the answer in both renders, so this one is not reduced.
  3. `loading` is true in the first render of a fresh answer, though nothing is asked: the bare query gave `loading: true, stale: false`
     and then `loading: false`, with no request. `isFetching` of TanStack Query was false, and the panels show a loader for it.
  4. With `keepPrevious`, when the next address fails the query still gives the answer of the address before, beside the error
     (`react.md`: "`error`: what the last request threw. The data stays"). TanStack Query gave no data then: the placeholder is for a
     request that runs. R16b gave website 1 with the error of website 2. Nothing but `stale` says that `current` is of another address
     (U-18), so `src/lib/shown.ts` remembers under which address it first saw each answer.
- **Smallest input:** for 3, `useQuery(api, '/a', { staleTime: 60_000 })` in a component that is shown, taken away and shown again.
- **Tests:** R3b, R6b, R16 of `caching.reads.test.tsx`.
- **Done:** by the helper. It keeps the answer before in `useState` for `keepPrevious`, takes what is on the screen for the address from
  `src/lib/shown.ts`, and does not count `loading` while the answer is younger than its `staleTime` and not `stale`. For that it reads
  the clock against `storedAt`: `api.known(url, { cache: { staleTime } }).fresh` was `false` for an answer one moment old (it seems to
  be about `hydrate()`; `api.md` names the field and does not say).

## U-32: a query aborts its request when its last reader goes (cannot replace)

- **Library:** torioki (`react.md`, "When it fetches": "one that runs is stopped when the component goes"). **App file:** `useResource.ts`.
- **What happened:** the `queryFn` of master took no `signal`, so TanStack Query let a request end and kept its answer. A page that is
  left before its answer and opened again sent nothing more; the port sends the request again (R7: 2 in place of 1, R8: 3 in place
  of 2; `compare.mjs`, steps 5 and 16: 15 requests in place of 12, 12 of them aborted). No option turns it off.
- **Tried, and not kept:** a call of the client beside the query, `api(url, { cache: { staleTime, tags } })`, to hold the request.
  Started in a `useEffect` it did not join the request of the query: 2 requests for each address (117 of the 151 tests of the helper
  failed). Started in a `useLayoutEffect`, before the query, R7 and R8 passed, and 18 tests failed, 14 of them because of it: a failure
  was asked for twice (R9), so was a drop. Only for a first load with no error: 11 failed, 7 because of it, R9 among them.
- **Smallest input:** `useQuery(api, '/slow')` in a component that is taken away before the answer and shown again: 2 requests.
- **Tests:** R7 and R8 stay `test.fails`.
- **What would make it plain:** an option of the query to let a request end, or a request that goes on while the client still has a
  caller for it.

## U-33: what a query can show is counted from when it was stored, and a later component gets another object (cannot replace)

- **Library:** torioki (`cache.md`, "Fresh and stale"; `react.md`: "When a refetch brings the same data, `current` stays the same object").
  **App files:** `src/lib/shown.ts`, `useResource.ts`.
- **What happened:** `gcTime` of TanStack Query began when the last reader of an answer went. torioki counts from when the answer was
  stored, and "only a query that is being read keeps what it shows for longer". So a page that was open for 6 minutes, left and opened
  again showed a loader (R13), and so did a component that came beside one that showed the answer (R14b). And the same object for an
  equal answer holds for a query that stays, not for one that comes after the refresh (R15).
- **Smallest input:** a component with `useQuery(api, '/a', { staleTime: 60_000 })`, shown for 6 minutes; a second one beside it: no data
  in it until the answer comes.
- **Tests:** R13, R14b, R15, F5b.
- **Done:** `src/lib/shown.ts` keeps, by address and share token, what the hooks show, for 5 minutes after the last one went, and gives a
  new answer the parts of the one before that say the same, as `replaceEqualDeep` did. `touch(key)` empties it for the key, as the key of
  a query was another one after it. It is a second, small cache above the one of torioki.
- **What a second cache needs (second review).** It has to hear of every drop, or it gives a dropped answer as a fresh one: W13 had the
  answer of `shown.ts` without `isFetching` while a request ran. It listens with `api.subscribe` now and matches a drop by the names of
  `api.where(url, { cache: { tags } })`, which is async: until the names are there an answer is taken for old. `api.invalidate` is async
  too, so between `touch()` and its event a query still gives the answer of before (W14); `touch` therefore makes the objects void itself.

## U-34: React Compiler gives a read of a module's state the answer of the first render (bug of the port, React Compiler)

- **Library:** none: `babel-plugin-react-compiler`, as U-29. **App files:** `src/components/hooks/useResource.ts`, `src/lib/shown.ts`.
- **What happened:** the helper reads what `shown.ts` keeps (`shownData(key)`, `ownData(...)`) and the clock (`isFresh(storedAt, staleTime)`)
  while it renders. The compiler takes a call whose arguments did not change for the same answer, so a component got what the call
  gave in its first render. After a `touch` the helper went on giving the answer of before as that of the address, and put it back
  into `shown.ts`: a website that was renamed and opened again before the answer showed the old name. Vitest does not run the
  compiler, so every test passed, the one for this case too (W15); only the browser showed it (`browser.mjs` of the second review).
  The first version of the caching fixes had the same fault and passed the browser checks it was given.
- **Smallest input:** `const kept = new Map(); export const read = key => kept.get(key);` and a hook that returns `read(key)`: compiled,
  it returns what the first render read, also after `kept.set(key, other)` and another render.
- **Test:** none in Vitest. In a browser: `scratchpad/r2/browser.mjs` ("shown after coming back").
- **Done:** `'use no memo'` in `useResource`. The hooks that call it are compiled as before.

## U-35: a query that gets another address and is rendered again right after asks twice (bug, fixed)

- **Fixed** in the builds of `C:\work\builds\fixes-0101b`: the fault was in re-runes (unreleased code), not in torioki. With them
  the two tests below are `test` again: 206 test files, 1750 pass, 5 expected failures; type check, `eslint src`,
  `next build --turbo`, `build:components` and the 18 smoke flows on the production build pass. What follows is how it showed.
  The same builds: a function as torioki `baseURL` throws now. The U-22 docs are right: the local build has the fix and
  still says 0.20.1.

- **Library:** torioki, `useQuery` of `torioki/react`: the build of 2027-01-01 and the one before give the same. In the app it shows
  since re-runes 0.20.1: the two tests below passed with 0.19.0 and fail with 0.20.1, also with the torioki build of before. What
  0.20.1 changed for them was not found; its `limits.md` says that a write outside a DOM event is rendered in a task of its own.
- **What happened:** `TeamManage.test.tsx`, "a deleted team is not asked for again ...": back on the page, `GET /api/teams/gone` is sent
  twice (4 requests, not 3). R16c: the component that went over to website 2 is rendered again when another one comes, and
  `/websites/2` is sent twice (3, not 2). In both the helper logs one component, the new address, a request, a render, a request.
- **Smallest input:** a component with `useQuery(api, url)`. Render it with `/a` and wait for the answer. Render it with `/b`,
  `await act(async () => {})`, and render it again with `/b` before the answer: `GET /b` is sent twice. With 20 ms between the two
  renders it is sent once, and so it is for a component that is rendered again with no change of address. `tags`, `staleTime`
  and `keepPrevious` make no difference.
- **Tests:** the two above, `test.fails` now. `compare.mjs` has no step for it: its requests are those of before.
- **Done:** nothing in the helper; it cannot keep React from rendering.

## Bugs of the app that master has too

Found by the attack runs, not from the port, and **not fixed**. Master was compared by its code, not run.

- **B4-1: signed out in another tab, the app ends in an endless redirect on a blank page.** `src/app/page.tsx` sends to `/login` as there is no token,
  `src/app/login/LoginPage.tsx` sends to `/` as `app.user` is still set: 220 navigations in 8 s, until a reload. From use: sign out in
  tab 2, then open a team not yet loaded in tab 1 (its 401 makes `App.tsx` go to `/`). `node migration/attacks/b4/switch.mjs E`.
- **B4-2: after a switch of the account in another tab, the answers of the first user are shown for up to 60 s.** The cache has no user in its keys
  (`src/lib/api.rune.ts`; in master the query keys had none either), and `app.user` stays the first one until a reload. Not reached in one tab:
  the sign-out loads the page anew. `node migration/attacks/b4/switch.mjs C`.

The attack runs, with what held and what was not covered: `migration/attacks/b3/FINDINGS.md`, `migration/attacks/b4/FINDINGS.md`.

## Found by the render attacks (B1, `migration/attacks/b1/FINDINGS.md`)

No finding about re-runes or torioki.

- **B1-1, app, port regression, fixed:** the `onSuccess` of a write ran after its component was gone, so a closed
  delete dialog could move the user. TanStack drops the callbacks of a call then; `useUpdateAction` and
  `useDeleteAction` now do the same.
- **B1-2, app, the same on master:** the events table slows with the square of its rows (4,000 rows: 38 s port,
  46 s master). Only a server that returns more rows than asked gets there. Not fixed.

## Found by the server and hydration attacks (B2, `migration/attacks/b2/FINDINGS.md`)

No port regression and no bug of the libraries.

- **App, the same on master:** a stored locale read at module load would cause a hydration error in a component
  that printed it in the server HTML (no page does today); an invalid stored locale, or an invalid date range with
  an invalid timezone, breaks pages.
- **re-runes, documented:** module-level state written on the server stays for the next request, with no warning.
  No server entry of the app imports a store.

## Found by the time and reload attacks (B5, `migration/attacks/b5/FINDINGS.md`)

No leak: the heap stays flat at about 31 to 33 MB over 1200 navigations. Edits under `next dev` recover; a code
edit of `app.rune.ts` or of a module it imports resets component state.

- **B5-F1, re-runes with React Compiler on Turbopack, rough:** a production stack in a component or hook points at
  wrong lines (line 10 maps to 55). Turbopack drops the loader maps and React Compiler does not keep the lines;
  `master` has no compiler. The statement in re-runes `docs/limits.md` that lines stay does not hold here. A rune
  file without compiled components maps correctly. Smallest input: a `throw` in `TimeFormatSetting.tsx`.
- **B5-F2, rough, cause not established:** the dev error overlay shows unrelated frames for a render throw in that
  component. Seen on one component.

## Found by the bug hunt over the diff (B6, `migration/attacks/b6/findings/`)

No confirmed regression. Fixed from code reading: the subscription is asked again on window focus too (the
listener was for visibility only), and `useDeleteAction` calls `onError`. Left, the same on master:
`handleAddColumn` in `BoardEditRow.tsx` would throw for an unknown row id, which the UI cannot give.
