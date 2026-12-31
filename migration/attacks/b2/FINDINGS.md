# B2: server and hydration

Port `2faab0545`, master `71b7be542`. The production builds, the builds with `BASE_PATH` and master's dev server ran from
clones; the port's dev server is the one on 3100.

**No bug of the port or of the libraries was found.** B2-1 to B2-3 fail on master too or are documented.

## B2-1: a stored locale mismatches as soon as a page has text in the server's HTML (app, master too, not reachable today)

- **File:** `src/store/app.rune.ts:30`: `$state` is made from `localStorage` when the module is evaluated.
- **Today it does not show:** the server's HTML has no text on the four pages asked (login, websites, preferences, a share), on
  either version (`html.mjs`). So the clean hard loads below say little about hydration of the stores themselves.
- **Smallest input:** a client component `<p>{app.locale}</p>` in a page, `umami.locale` = `"de-DE"`, hard load: "Hydration
  failed because the server rendered text didn't match the client". The tree is made again and ends right.
- **Reproduce:** `node migration/attacks/b2/first-paint.mjs <clone> <port|master>` (dev server, in a clone).
- **Master:** the same for the locale. For `dashboard` master fails too and the port does not: `persisted` gives the
  first value while hydrating.
- **Library:** says so in `docs/server-components.md` ("Do not read `localStorage` ... where a module is initialised").

## B2-2: module state written in a route handler is seen by the next request, without a warning (re-runes, documented)

- **Smallest input:** a route that reads `app.user`, then calls `setUser({ username })`: the second request reads the name of the
  first. `node migration/attacks/b2/boundary.mjs <clone>`.
- **Not reachable in the app:** no server entry imports a store (below). The docs allow the write and warn of private data.
- **Master:** not run; a zustand store is a module object too.

## B2-3: stored settings that are not valid break pages (app, master too)

- `umami.locale` = `"xx-XX"`: `Unexpected token '<'` as an unhandled rejection on each page (`useLocale.ts:33`, the 404 page is
  parsed as JSON). `umami.date-range` = `"garbage"` and `umami.timezone` = `"Not/AZone"`, stored together with it: `RangeError:
  Invalid time value`, and the error text instead of the content. Which of the two causes it was not separated.
- **Reproduce:** `node migration/attacks/b2/hydrate.mjs out.json broken`. Same pages and same messages on master.
- Text that is not JSON (`notJson`) is harmless: the defaults are used.

## No difference found

- **Hard loads** (`hydrate.mjs`): 21 addresses with 6 sets of settings, 126 loads on each of four servers (production and dev,
  port and master). No hydration message and no re-runes or torioki warning. In production, address, language, direction and
  text (digits masked) are the same on both; in dev too, but for the stack trace of B2-3 on the share page. The attributes and
  texts that React has in its props are in the DOM, but for the animated numbers (`8s` for `0s`), which are so on master too.
  The production share pages were run apart, as the first run had no valid share.
  Not covered: `sidenav-collapsed` is not stored by either version, so there is nothing to load.
- **One request's state in another's HTML** (`leak.mjs`): 15 addresses, 540 requests, 45 at once, each with its own token,
  cookie and language: the markup is always that of the first answer, and no marker, token or slug of another request. As the HTML
  has no text (B2-1), this is weak; the next two points carry more.
- **Rune files on a server** (`server.attack.tsx`, 7 tests in Node, all pass): a write while rendering throws and changes nothing;
  `useGlobalState` leaves nothing for the next render; a `query` read in a render sends nothing; two visitors with other
  tokens, together or one after the other, get their own answers from a torioki client. The app's own client cannot ask
  on a server: `Invalid URL`, which is U-4.
- **Requests made by the server while rendering:** none on six pages, on both (`fetch` of `next start` was logged).
- **Boundaries** (`graph.mjs`): of 339 server entries (routes, pages, layouts, `i18n`, `queries`) none reaches a rune file, a
  store or one of the libraries without a `'use client'` file between. In the production build (`bundle.mjs`) none of the
  164 route handlers loads a chunk with re-runes or torioki; one chunk matches the pattern for TanStack Query, on master too.
- **A Server Component that imports a rune file** works and shows the defaults (`boundary.mjs`). One that calls a hook of the app
  without `'use client'` gets Next's usual error about `useEffect`, a 500.
- **`BASE_PATH=/umami`** (production): 42 hard loads as master. `flows.mjs` (not signed in, sign in, a link, `?locale=`, preferences,
  logout) lands on the same addresses, and no request leaves the base path.
- **`BASE_PATH` with `API_URL` on another origin:** the same flow passes; `/auth/...` goes to the app and the rest to `API_URL`,
  as on master. Writes other than the sign-in were not tried there.

## Notes

- `shares.mjs` makes two shares for the runs and `shares.mjs clean` removes them (done).
- Hook tests: `node node_modules/vitest/vitest.mjs run -c migration/attacks/b2/vitest.config.ts`.
- In Git Bash set `MSYS2_ENV_CONV_EXCL=BASE_PATH`, or `/umami` becomes a Windows path and the build stops.
