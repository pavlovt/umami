# Findings: Umami on re-runes and torioki

U-1 to U-20 were found with `@re-runes/core` and `@re-runes/react` 0.19.0 and `torioki` 0.31.1 from npm; U-21 to U-23, and the
`keyed` part of U-11, with the local builds of the same version numbers (see "Versions"). Three kinds: **bug** (the
library does the wrong thing), **cannot replace** (the app needs what the library does not have), **rough** (it
works, but the code got worse, or the docs led the wrong way).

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
| U-12 | bug | torioki, re-runes | no | A bound `resource` has no `refetchInterval`, and its `refetch()` asks for nothing while the answer is fresh by the `staleTime` of the call |
| U-13 | rough | torioki | no | `run` of an action never rejects, and gives `undefined` for a failure |
| U-14 | rough | torioki | no (a DELETE drops nothing) | A page that deletes what it shows asks for it again; a resource has no `stop()` |
| U-17 | cannot replace | torioki | no (the helper remembers the error that was put away) | An `action` has no `reset()`: its error stays until the next run |
| U-18 | rough | torioki | no (those hooks are a `query`) | A `resource` does not say whether what it shows is old, and `stale` of a `query` is more than `isPlaceholderData` was |
| U-19 | cannot replace | torioki | no (a listener of the hook) | `refetchOnFocus` asks only for a stale answer: no `refetchOnWindowFocus: 'always'` |
| U-20 | rough | torioki, re-runes | no | One `resource` or `query` is one call: a query that made several GETs becomes one per address |

| U-21 | bug | re-runes (local build) | no (not used) | `keyed`: a family that is not itself an exported constant (in an object, or given by a function) never loads in a component |
| U-22 | bug | torioki or re-runes (local build) | yes: `keyed` is not used in the helper | An answer that was dropped while nobody read it is given by the first render as settled: `loading` is `false`, then `true` |
| U-23 | rough | torioki, re-runes (local build) | no (not used) | A shared or `keyed` resource does not see `vary`: the answer for one header value is shown under another |
| U-24 | rough | re-runes | yes: the package pins the exact versions | A library built with the plugin imports `@re-runes/react/internal`; no page says how to publish one |
| U-25 | rough | torioki (local build) | no | `torioki` asks for `@re-runes/*` `>=0.20.0` as peers, the local builds are 0.19.0 |

## Versions

The branch ends on the local builds in `C:\work\builds` (2026-12-31): `@re-runes/core`, `react`, `transform`, `vue`, `angular` 0.19.0 and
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
- **Done:** worked around: the timer calls `api.invalidate({ exact: path })`, and every resource that shows the answer asks
  again, with one request. It does not ask while the tab is hidden, as TanStack Query did not. `useResource` gives no `refetch`.

## U-13: `run` of an action never rejects (rough)

- **Library:** torioki. **App files:** `useUpdateAction.ts`, `useDeleteAction.ts`.
- **What happened:** the forms do `const website = await mutateAsync(data); await onSave?.(website)`: a failure must stop them.
  `run` resolves with `undefined` for a failure and keeps it in `error`, and `undefined` is also what a write with an empty
  answer gives. An action has one input and is made once, so the path and the parameters of the render go in with it.
- **Smallest input:** `const save = action(() => api.post('/fails', {})); await save.run()` gives `undefined`.
- **Test:** `useResource.test.tsx`, "a failed write rejects with the error of the API ...".
- **Done:** the helpers read `error` after `run` and throw it. What would make it plain: `run` that says how it ended, as the one of a stream does.

## U-14: a page that deletes what it shows asks for it again (rough)

- **Library:** torioki. **App files:** `useDeleteAction.ts`, `WebsiteDeleteForm.tsx`, `WebsiteProvider.tsx`.
- **What happened:** in the browser, with `api.delete('/websites/{id}')`: `DELETE /api/websites/{id}`, then `GET /api/websites/{id}`
  from the provider of the page, before the app leaves the page. The app did not ask that before. `invalidation.md` names the case and
  says to call `stop()` of the query first; a resource has no `stop()`, and the form does not hold the resource of the provider.
- **Smallest input:** a component that shows `resource(() => '/things/1')` and calls `api.delete('/things/1')`.
- **Test:** `useResource.test.tsx`, "a DELETE drops nothing by itself ...".
- **Done:** `useDeleteAction` sends `invalidates: false`, and `touch` says what is old, as before. A POST keeps the rule of torioki:
  `POST /api/websites/{id}` and one `GET /api/websites/{id}`, also with the `touch` after it. To decide: whether the deletes
  should name what they drop (`invalidates: [...]`) when all hooks are ported.

## U-15: a POST followed by `touch` can ask for the same address twice (rough)

- **Library:** torioki. **App files:** `useUpdateAction.ts`, `modified.rune.ts`, the share and link forms.
- **What happened:** U4 batch 1, in the browser on the dev server. After `POST /api/links/{id}/shares` and `touch('shares')`,
  `GET /api/links/{id}/shares` is sent twice, about 10 ms apart: the drop of the write asks, and the drop of the tag asks again.
  The same for pixels, for `GET /api/share/id/{id}` after its POST, and after a link edit for `GET /api/links` and
  `GET /api/links/{id}`. U3 saw one request for a website ("U3: the pattern"), so it is not always so. U4 batch 4: after saving or removing a
  saved replay, `GET .../replays/saved/{replayId}` and the list that is shown are each sent twice.
- **Smallest input:** not reduced.
- **Test:** none.
- **Done:** left as it is, every `touch` stays. The screen is right; it is one request more than before.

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
