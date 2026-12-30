# Baseline (G2)

Measured on the code of `master` (3.5.1, upstream 71b7be542), Windows 11, Node 26.15.1, on 2026-12-31.

| Check | Before |
| :--- | :--- |
| Tests (`vitest run`) | 196 files, 1559 tests, all pass, 91 s |
| Type check (`tsc --noEmit`, after `build:packages`) | 0 errors |
| Lint (`biome lint .`) | 9 errors, 14 warnings, 8 infos (all in upstream code) |

The build, the bundle size and the X18 measurements follow in the table below once taken.
