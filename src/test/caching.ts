import type { ReactNode } from 'react';
import { useDeleteAction } from '@/components/hooks/queries/useDeleteAction';
import { useUpdateAction } from '@/components/hooks/queries/useUpdateAction';
import { api } from '@/lib/api.rune';
import { setShareData, setUser } from '@/store/app.rune';
import { touch } from '@/store/modified.rune';

// What `caching.*.test.tsx` needs of the app, as the port has it. `migration/caching/old/caching.ts`
// is the same for master (TanStack Query), so that the same tests run on both.

export const name = 'port';

/** What `Providers.tsx` puts around the app for the data hooks: nothing. */
export function Client({ children }: { children: ReactNode }) {
  return children;
}

export { setShareData, setUser, touch, useDeleteAction, useUpdateAction };

/** The drop without `touch` that some writes make: what was `invalidateQueries({ queryKey })`. */
export const drop = {
  twoFactorStatus: () => api.invalidate({ tags: ['2fa-status'] }),
  userTwoFactor: (id: string) => api.invalidate({ tags: [`user-2fa-status:${id}`] }),
  user: (id: string) => api.invalidate({ tags: [`user:${id}`] }),
  team: (id: string) => api.invalidate({ tags: [`teams:${id}`] }),
  websiteStats: () => api.invalidate({ tags: ['websites:stats'] }),
};
