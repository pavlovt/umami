# B5: time and memory, developer experience

Branch `re-runes`, Next 16.4.6 (Turbopack), 2026-12-31. All temporary source edits were reverted.

## (a) Heap: no leak

`node migration/measure.mjs` on a clean production build (port 3101):

| | before the port | after (baseline) | now |
|---|---|---|---|
| Heap, start / after 200 navigations | 24.5 / 30.5 MB | 27.6 / 31.5 MB | 25.3 / 30.2 MB (25916 / 30900 KB) |

Now also: first screen median 962 ms (852 to 1005), static JS 5964 KB (1918 KB gzip) in 111 files.

`node migration/attacks/b5/heap.mjs 1200` (KB of used heap after a forced GC, every 100 navigations):
25941, 31688, 32476, 31777, 33585, 32439, 32668, 40807, 33051, 30896, 30967, 31005, 31074.
Warm-up in the first 100, then flat; one spike at 700 that went away. Documents (20) and event listeners
(675) constant, DOM nodes 3919 to 4068. No page errors. That run's build had the two inert `throw` lines of (c).

## (b) Dev server, editing while it runs (`hmr.mjs`, `hmr-state.mjs`)

| Edit | Result |
|---|---|
| Component markup | Component state kept (`$state` and `useState`), module state kept |
| `app.rune.ts`, comment only | All kept |
| `app.rune.ts`, getter body / new export | No full reload; new code live; all module state re-initialised, component state reset |
| `src/lib/storage.ts` (plain module that `app.rune.ts` imports) | Same: all reset |
| Syntax error in `app.rune.ts`, then fixed | Build overlay; page keeps running; recovers without a reload |
| `throw` at module level of `app.rune.ts`, then removed | Overlay with the right file and line (46:7); full page reload, twice; recovers |
| `app.rune.ts` moved, importers not yet changed | "Module not found" overlay; page keeps running |
| Importers changed to the new path | Recovers without a reload; Reset button and display in step; state re-initialised |

- The component reset on a store edit is not specific to `$state`: the `useState` control in the same component
  reset too. Likely cause (not verified): the re-run of `app.rune.ts` drops `user`, so `App.tsx` unmounts the
  page while it asks for the login again. On `master` the zustand store also began with `user: null` at module
  level, so this is not expected to be new.
- No console errors beyond the ones the broken edits are meant to give. "Writer and reader on different module
  instances" was not seen (Reset after each kind of edit updated the select).
- Not tried: moving a component file, a `.rune.ts` with `$derived` or `$effect` at module level (the app's
  stores have none), a server-rendered page.

## (c) Source maps

### F1 (DX bug): production stacks in components point into compiled code, at wrong lines

Build with `productionBrowserSourceMaps: true`, two temporary throws (header of `sourcemaps.mjs`).

| Throw / frame | Real line | Line the map gives |
|---|---|---|
| `store/app.rune.ts`, `setTimeFormat` | 91 | 91, correct (the text there is the real line) |
| `TimeFormatSetting.tsx`, render | 10 | 55 |
| same file, call of `setTimeFormat` | about 14 | 61 |
| same file, Reset `onPress` | about 25 | 184 |

The file on disk has 30 lines. The embedded "source" is React Compiler output (`t20 = () => ...`,
`_setTimeFormat.get()`). `scan-maps.mjs` over the whole build: of the `src/` files in the maps, 312 `.tsx` and 81
`.ts` hold re-runes plus compiler output (up to 730 extra lines), 77 `.tsx` and 10 `.ts` compiler output without
re-runes (up to 447 extra), 38 are as on disk.

- Cause: two loaders under Turbopack. The re-runes loader returns a map and keeps line numbers (`lines.mjs`), and
  Turbopack drops it. React Compiler, turned on by the port (`master`'s `next.config.ts` has no
  `reactCompiler`), rewrites the file again without keeping lines, and its map is lost too.
- `@re-runes/react` `docs/limits.md` says production stacks "show the rewritten code, on the right lines". With
  React Compiler on, that holds for a plain `.rune.ts` only, not for components or hooks.
- Smallest input: any component with `$state`, `reactCompiler` on, `productionBrowserSourceMaps: true`, a `throw`
  in render.
- Production builds do not ship source maps by default here, so this affects debugging and error tracking only
  if they are turned on.

### F2 (DX bug): the dev overlay does not map frames of components that re-runes rewrites

`dev-overlay.mjs`: `if (timeFormat) throw new Error('b5-dev')` on line 10 of `TimeFormatSetting.tsx`.
The overlay shows the code frame of `app/(main)/settings/preferences/page.tsx (5:10)`, not of the throw, and the
call stack has `TimeFormatSetting$ file:///C:/work/umami/.next/dev/static/chunks/….js (1120:15)`.
Control (`dev-overlay.mjs plain`): the same throw in a new file without runes, rendered by the same component,
shows `B5Plain.tsx (2:17)` with the right code frame, while its parents stay unmapped.

- So in dev a render error in a rewritten component does not lead to its source line. Rune modules do (b).
- The chunk's `.map` on disk does resolve these positions (to the loader's output, not the original file), so why
  the overlay gives up was not established. The source text held for the file has the re-runes import: the
  loader's own map is not chained in dev either.
- Only one component was tried.

## Notes on the run

- Changing `next.config.ts` made the running dev server on 3100 restart itself (new process id). It is still up.
- A path-separator bug in the first version of `hmr.mjs` left the probe lines in `TimeFormatSetting.tsx` after
  each of its first two runs, for a few minutes. Reverted with `git checkout` of that file; script fixed.
  Anyone reading that file during B5 may have seen a `$state` counter that is not part of the branch.
- `.next` was rebuilt from the clean tree at the end.
