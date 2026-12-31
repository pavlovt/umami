// @ts-nocheck: this file is for master, which has TanStack Query and other hook names.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useDeleteQuery } from '@/components/hooks/queries/useDeleteQuery';
import { useUpdateQuery } from '@/components/hooks/queries/useUpdateQuery';
import { touch } from '@/components/hooks/useModified';
import { setShareData, setUser } from '@/store/app';

// `src/test/caching.tsx` for master (71b7be542). `migration/caching/old.mjs` puts it there.

export const name = 'master';

// As in `src/app/Providers.tsx` of master.
const client = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false, staleTime: 1000 * 60 },
  },
});

export function Client({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export {
  setShareData,
  setUser,
  touch,
  useDeleteQuery as useDeleteAction,
  useUpdateQuery as useUpdateAction,
};

const invalidate = (queryKey: unknown[]) => client.invalidateQueries({ queryKey });

export const drop = {
  twoFactorStatus: () => invalidate(['2fa-status']),
  userTwoFactor: (id: string) => invalidate(['user-2fa-status', id]),
  user: (id: string) => invalidate(['users', { userId: id }]),
  team: (id: string) => invalidate(['teams', { teamId: id }]),
  websiteStats: () => invalidate(['websites:stats']),
};
