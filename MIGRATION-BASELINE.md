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

Measured again at `b5bf5dc85`, in a clone, the production build on port 3131.

| Check | Before | After |
| :--- | :--- | :--- |
| Tests (`vitest run`) | 196 files, 1559 pass, 91 s | 206 files, 1749 pass, 6 expected failures, 197 s |
| Type check, build | pass | pass |
| Lint (`biome lint`, without `migration/`) | 9 errors, 14 warnings, 8 infos | the same |
| Lint (`biome lint .`) | the same | 21 errors, 34 warnings, 10 infos: the more are in the scripts of `migration/` |
| Lint of the rune rules (`eslint src`) | not there | clean |
| All client JS | 100 files, 5110 KB, 1553 KB gzip | 111 files, 5975 KB, 1922 KB gzip |
| JS of a website's overview | 17 files, 3290 KB, 977 KB transferred | 20 files, 3550 KB, 1077 KB transferred |
| Time to a filled overview, median of 5 | 813 ms (732 to 1113) | 818 ms (775 to 955) |
| Heap before and after 200 navigations | 24.5, 30.5 MB | 25.7, 32.1 MB |
| `src/` without tests and `src/test` | 117,966 lines, 1269 files | 118,104 lines, 1276 files |

The smoke flows were not run again for this table.
