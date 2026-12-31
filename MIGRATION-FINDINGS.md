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

No finding about re-runes in U1: `withReRunes`, the ESLint plugin and the Vite plugin for Vitest worked as their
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
