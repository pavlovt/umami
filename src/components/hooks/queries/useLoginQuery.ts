import { $effect, useFactory } from '@re-runes/react';
import { type ApiError, resource } from '@/lib/api.rune';
import { app, setUser } from '@/store/app.rune';

export function useLoginQuery() {
  const user = app.user;

  // A POST that reads. With a `cache` of its own torioki takes it for a read: one request for all
  // who ask at once, and it drops nothing. `useResource` is for a GET only (`MIGRATION.md`, U4).
  const query = useFactory(() =>
    resource<any>(
      () => ({ url: '/auth/verify', method: 'POST', body: {}, cache: { staleTime: 0 } }),
      { when: () => !app.user },
    ),
  );

  // An answer that is kept may be of a user who has logged out since: only the new one is taken.
  $effect(() => {
    if (!app.user && !query.loading && !query.error && query.current) {
      setUser(query.current);
    }
  });

  return {
    user,
    setUser,
    isLoading: !user && query.loading,
    isFetching: !user && query.loading,
    error: (query.error ?? null) as ApiError | null,
  };
}
