
## partition2 (src/app, src/components minus hooks) - run 1

P2-01 · src/app/(main)/boards/[boardId]/BoardEditRow.tsx:48-56 · precondition: rowId not in draft.rows → expected: no-op or clear error → actual: `row` is undefined, `row.columns.push` throws TypeError (the `if (!row)` branch assigns draft.rows[-1] and still uses the stale `row`) · Suspected · Low (unreachable in normal UI flow; rowId comes from the rendered row) · pre-existing, identical on master (71b7be542 BoardEditRow.tsx:48-60) · not a port regression · no repro run · root cause: branch logic.

P2-02 · src/app/(main)/settings/preferences/TimeFormatSetting.tsx (working tree only, not in HEAD) · a debug counter button "b5 edited {n}" and a `$state` counter, plus imports from `@/store/b5moved.rune` (also in SessionModal, LoginForm, LoginTwoFactorPage, LogoutPage, useLoginQuery, useShareTokenQuery in the working tree) · expected: no debug UI · actual: a visible debug button would ship if committed · Suspected (uncommitted edit by another session; HEAD is clean) · Medium if committed · no repro (not committed) · root cause: temporary experiment left in the worktree.

Checked, no regression found:
- Write-flow invalidations: ErrorIssuePage status PATCH now calls api.invalidate({tags:[`errors:${websiteId}`]}), matching the tag used by ErrorShared.tsx:43. Old onSuccess invalidation of ['errors', websiteId] is covered.
- touch/toast/onSuccess counts old vs new across all changed partition files: only differences are TeamDeleteForm (touch('teams:id') dropped on purpose, documented in its header comment), TeamManage (+1 touch), share create forms (+onSuccess touch('shares')), GoogleAds (+invalidate tag).
- Loading/error states: DataGrid and LoadingPanel keep the same props and branches; LoadingPanel and Avatar gained 'use no memo' without rune reads.
- BoardProvider changeParameters (in-place mutation of $state): repro P2-R1 passes. A 'use no memo' provider mutating $state.board.parameters.rows.push re-renders a consumer that reads board.parameters.rows. So the in-place row add path is not broken by compilation. Repro: migration/attacks/b6/repros/partition2__board_changeparameters_rerender.test.tsx (log alongside, PASS). Config: migration/attacks/b6/repros/vitest.partition2.config.mts. Run: node node_modules/vitest/vitest.mjs run --config migration/attacks/b6/repros/vitest.partition2.config.mts
- Rune-using components without 'use no memo': only TimeFormatSetting.tsx (see P2-02).
