# Findings: Umami on re-runes and torioki

Against `@re-runes/core` and `@re-runes/react` 0.19.0 and `torioki` 0.31.1, from npm. Three kinds: **bug** (the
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
- **Done:** left failing, not worked around.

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
