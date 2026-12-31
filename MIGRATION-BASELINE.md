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

- Deleting a team can land on `/websites` instead of `/settings/teams`: the deleted team is refetched while
  still shown, answers 404, and `src/app/(main)/App.tsx` redirects. It happened every time on the dev server.
  On a production build the first 6 runs did not show it, but later alternating runs did (master 21 of 30, the
  port before the fix 24 of 30), so it is a race that is older than the port. Fixed on `re-runes` (404885fbf).

## After the port (U6)

| Check | Before | After |
| :--- | :--- | :--- |
| Tests (`vitest run`) | 1559 pass | 1602 pass, 2 expected failures (U-5, U-7) |
| Type check, build | pass | pass |
| Lint (`biome lint .`) | 9 errors, 14 warnings, 8 infos | the same |
| All client JS | 5110 KB, 1553 KB gzip | 5962 KB, 1917 KB gzip |
| JS of a website's overview | 3290 KB, 977 KB transferred | 3537 KB, 1073 KB transferred |
| Time to a filled overview, median | 813 ms | 806 ms |
| Heap before and after 200 navigations | 24.5, 30.5 MB | 27.6, 31.5 MB |

`src/` without tests: 238 files changed, 1974 lines added, 2397 removed. The measurements were taken before
404885fbf, on the local builds of the libraries.
