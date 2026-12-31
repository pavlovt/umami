# B4: session

Merged into `MIGRATION-FINDINGS.md`: B4-3 is U-30; B4-1 and B4-2 are in its last section, not fixed.

Run against the dev server on port 3100 (local builds of re-runes and torioki), headless Chromium. "Master" is
71b7be542, compared by reading its code; it was not run. The scripts make and delete their own `b4-` users.

## B4-1: signed out in another tab, the app ends in an endless redirect on a blank page (bug)

- **App**, not the port: `src/app/page.tsx`, `src/app/login/LoginPage.tsx`, `src/app/(main)/App.tsx` (line 49).
- **What happened:** `/` sends to `/login` as there is no token; `/login` sends to `/` as `app.user` is still set.
  220 navigations in 8 s, blank page, until a reload.
- **Smallest input:** a signed-in tab, the token removed, then `router.push('/')`.
- **From use:** sign out in tab 2, then open a team not yet loaded in tab 1: its 401 makes `App` go to `/`. By the code,
  choosing the own account in `TeamsButton` goes to `/` too (not tried).
- **Reproduce:** `node migration/attacks/b4/switch.mjs E` (and `D`).
- **Master:** the same by its code: `page.tsx` and `LoginPage.tsx` have no diff, the effect in `App.tsx` neither.

## B4-2: after a switch of user without a reload, the first user's answers are shown for up to 60 s (bug)

- **App:** `src/lib/api.rune.ts` (the cache has no `scope`; `vary` names the share token only).
- **What happened:** tab 1 is user one; tab 2 signs out and signs in as two. Tab 1 keeps showing one's boards and
  websites from its cache with no request, but two's links, all under one's name. After 60 s `/boards` shows two's
  boards, and `/users/<one>/websites` is a 401. `app.user` stays one until a reload.
- **Smallest input:** two calls of one path within the `staleTime`, the token replaced in between: 1 request.
- **Reproduce:** `node migration/attacks/b4/switch.mjs C`.
- **Master:** the same by its code: `['boards', { teamId, ... }]` and `['links', ...]` have no user, the QueryClient is
  of the module with `staleTime` 60 s, and `useLoginQuery` has `enabled: !user`.
- **Not reached through the app in one tab:** the menu's sign-out loads the page anew, and nothing of one was shown to two
  (`switch.mjs A`).

## B4-3: the docs say that a `query` keeps two accounts apart; with the token in the client's `headers` it does not (docs)

- **Library:** torioki, `docs/re-runes.md`, "resource or query": "Two accounts in one tab: kept apart by the key of the
  cache", and "A query needs none of it".
- **What happened:** with `createClient({ headers: () => ({ authorization: token }) })`, a `query` read as A and then as B
  gives A's answer, also from a new `query`: 1 request. `docs/cache.md` does say that the client's own credentials are
  one account, so the two pages disagree.
- **With `vary: ['authorization']` or `scope: () => token`** both `query` and `resource` give B's answer (2 requests).
- **Reproduce:** `node migration/attacks/b4/lib-query-account.mjs`; also `lib-account.mjs`: rows 1 to 3 and 5 (B who asks while
  A's request is under way gets A's answer). Its row 4 for `resource` had no reader and says nothing.
- **Master:** does not apply.

## Seen once, not reproduced

In one run of `share.mjs I` a `router.push` from one share to another of the same site did not happen: the address stayed
`/share/<small>` for 3.5 s, with no request, and Back from the next page led there. Not again in 8 rounds of the same order
(`share-seq.mjs`, 56 pushes) nor in 36 pushes of `share-lost.mjs`. The cause is not known; the network attack was using the
same dev server.

## Held

- **Sign-out from `/logout`, then another user** (`switch.mjs A`): websites, boards, links, teams are the second user's.
- **Token renewed by a password change** (`switch.mjs G`): the next requests of both tabs carry the new token.
- **A share visited by another signed-in user, then the app, the share again, signed out, reloaded** (`share.mjs H`): the
  share header is on every call of the share and on none of the app; the app page of that site is a 401 for that user.
- **Owner: app page, share, app page** (`share.mjs K`): the share asks for its own answers, the app gets its own back.
- **One share after another** (`share.mjs I`): two shares of one site, two sites, two owners, three pushes at once: each has
  its own token, site and menu. U-23 does not reach the app: resources belong to components, and
  `ShareProvider` unmounts them between shares.

## Not checked

- The back/forward cache: the dev server's pages were never restored from it (`persisted: false`), so whether Back after a
  sign-out can bring back a page with the first user's cache needs a production build (`share.mjs B`).
- Redis sessions, two-factor sign-in, cloud mode, Firefox and WebKit.
