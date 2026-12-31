# B1 (render): findings

Scripts: `node migration/attacks/b1/<name>.mjs`, `BASE_URL` for another server. The port with StrictMode on, the port
without React Compiler and master (`71b7be542`) ran from clones, each on its own dev server.
`reactStrictMode` is `false` on this branch and on master, so StrictMode is not a regression test of the app but an attack.

## B1-1: a write that ends after its component is gone still runs its `onSuccess` (app, regression)

- **Files:** `src/components/hooks/queries/useUpdateAction.ts`, `useDeleteAction.ts` (`mutateAsync`: `options?.onSuccess?.(answer)`).
- **What happened:** the user confirms the deletion of a website, closes the dialog while the DELETE is under way and goes to
  `/links`. When the answer comes the app takes the user from `/links` to `/websites`.
- **Smallest input:** `mutateAsync(null, { onSuccess: () => router.push('/websites') })`, unmount, then the answer.
- **Reproduce:** `node migration/attacks/b1/unmount-write.mjs` (the DELETE is answered by a mock after 5 s, nothing is deleted).
- **Master:** does not: the user stays on `/links` (same script, run on master). `MutationObserver` of TanStack Query calls
  the callbacks given to `mutate`/`mutateAsync` only while it has listeners, so not after an unmount.
- **At hook level:** the last test of `render.attack.tsx` fails on purpose (`onSuccess` called 1 time, 0 expected).
- **Also by this code (read, not run):** the same callbacks store the new token after a change of password
  (`PasswordEditForm.tsx`) and `touch` the lists. There the port is the better one: on master a dialog closed too early leaves
  the old token or an old list. So a fix should keep these and hold back only the navigation.

## B1-2: thousands of rows in the events table freeze the page, time grows with the square of the rows (app, master too)

- **File:** `EventsTable.tsx`, not changed by the port. The table is not virtual; the cause inside it was not looked for.
- **Reproduce:** `node migration/attacks/b1/table.mjs <rows> 1`: rows by a route mock, dev server, one run each, from the click on
  "Activity" to the rows on the screen:

  | rows | port | master |
  |---|---|---|
  | 500 | 1.1 s | 1.1 s |
  | 1,000 | 2.8 s | not measured (a page load timed out) |
  | 2,000 | 10.3 s | 9.1 s |
  | 4,000 | 37.7 s | 45.5 s (another run on the machine at the time) |
  | 10,000 | not on the screen after 400 s | not run |

- **Requests:** one for the table on both. At 2,000 rows master was faster, at 4,000 the port: no difference beyond noise. The app asks for its own page size, so
  only a server that answers with more rows than asked for gets here.

## No difference found

- **React Compiler off:** the smoke suite passes (18 of 18), the request counts of the 14 pages are the same as with it, and B1-1
  happens too, so it is not of the compiler. `switches.mjs` shows that a server really has the compiler or StrictMode on or off.
  The table was not timed without the compiler.
- **StrictMode on:** the smoke suite passes: 17 of 18 in one run; "share link" failed there on a page load timeout while
  the dev server compiled, with a dropped database connection, and passed alone. On 14 pages (`strict.mjs`) the
  request counts are those of the port without StrictMode and of master, nothing is asked twice.
- **Suspense** (`suspense.attack.tsx`): a sibling that waits at the mount, or hides a shown component, with and without another
  path meanwhile: `useResource` shows and asks what a plain `useEffect` does.
- **Transitions** (`render.attack.tsx`): the old answer stays, a path of an abandoned transition is never asked for, and three
  readers of a rune file do not tear.
- **Unmount during a GET:** aborted, no error, the next component asks again. `unmount-read.mjs` (18 quick navigations): 40 of 46
  requests aborted, none left without an end.

Hook tests: `npx vitest run -c migration/attacks/b1/vitest.config.ts`.
