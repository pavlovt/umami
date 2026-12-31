# Umami on re-runes and torioki

## Status (paused a third time at the owner's word, 2026-12-31)

**Done**
- G1: the app runs as it is on port 3100 with seed data (`migration/`, "Running it" below).
- G4: the inventory (`MIGRATION-INVENTORY.md`), written by a subagent from the code; reader lists come from
  import names.
- G2, part: tests (196 files, 1559 tests, all pass), type check (0 errors), lint (`MIGRATION-BASELINE.md`).

**Half-done**
- G2: no production build, bundle size or X18 measurements yet.
- G3: the smoke flows were started twice by an Opus agent and stopped both times. No file was written.

**Not verified**
- No page was looked at in a browser; only `/api/heartbeat` and the seed script's API calls answered.
- The inventory's remark that Refresh (`RefreshButton.tsx`) refetches nothing was read from code only.

**Not started:** U2 to U6, B, R1. U1 is done: see "U1: the way in" below and `MIGRATION-FINDINGS.md`.

**Next step:** G3, the smoke flows in `migration/smoke/` (Opus, high), then the rest of G2, then U1 (Fable,
high). The database is in memory: after `docker compose stop` run migrate and `seed.mjs` again. The published
packages are `@re-runes/core` and `@re-runes/react` 0.19.0 and `torioki` 0.31.1.

On the last resume (nothing new was done in the repository) Docker Desktop had to be started first. The smoke
flows are still unwritten. On the resume before it the database started, migrated and seeded, and the dev server answered. `seed.mjs` can fail once
with a headers timeout while a route compiles for the first time; run it again. The repository moved to
`C:\work\umami` (an SSD) with a fresh install; the old copy on D: is not used.

Branch `re-runes`; `master` stays equal to upstream. Findings are in `MIGRATION-FINDINGS.md`, numbers in
`MIGRATION-BASELINE.md`, what there was to move in `MIGRATION-INVENTORY.md`.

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
