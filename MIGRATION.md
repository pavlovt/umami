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

**Not started:** U1 to U6, B, R1. `src/` is the same as `master`. `MIGRATION-FINDINGS.md` does not exist yet.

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
