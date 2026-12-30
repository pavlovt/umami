# Umami on re-runes and torioki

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
