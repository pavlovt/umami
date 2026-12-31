# Baseline (G2)

Measured on the code of `master` (3.5.1, upstream 71b7be542), Windows 11, Node 26.15.1, on 2026-12-31.

| Check | Before |
| :--- | :--- |
| Tests (`vitest run`) | 196 files, 1559 tests, all pass, 91 s |
| Type check (`tsc --noEmit`, after `build:packages`) | 0 errors |
| Lint (`biome lint .`) | 9 errors, 14 warnings, 8 infos (all in upstream code) |

| Production build (`next build --turbo`) | succeeds |
| All client JS (`.next/static`) | 100 files, 5110 KB, 1553 KB gzip |
| JS loaded by a website's overview | 17 files, 3290 KB, 977 KB transferred |
| Time to a filled overview (production, 5 runs) | median 813 ms (732 to 1113) |
| Heap before and after 200 navigations | 24.5 MB, 30.5 MB |
| Smoke flows (`migration/smoke/`) | 18 flows; 3 runs in a row on the dev server, 1 run on the production build |

The last five rows are from `migration/measure.mjs` and the smoke config, with the demo data seeded.

## App behaviour found before any change

- Deleting a team lands on `/websites` instead of `/settings/teams` on the dev server: the deleted team is
  refetched, answers 404, and `src/app/(main)/App.tsx` redirects. It did not happen on the production build
  (6 runs). The smoke flow expects the failure unless `SMOKE_PRODUCTION=1`.
