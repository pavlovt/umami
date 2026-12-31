import { $effect } from '@re-runes/react';
import { api } from '@/lib/api.rune';
import { DEFAULT_SUBSCRIPTION, type Subscription } from '@/lib/subscription';
import { app } from '@/store/app.rune';
import { useConfig } from './useConfig';
import { useResource } from './useResource';

// Each feature lists the plans that include it.
const FEATURES = {
  replays: ['isBusiness'],
  searchConsole: ['hasSubscription'],
  googleAds: ['hasSubscription'],
  links: ['hasSubscription'],
} as const satisfies Record<string, readonly (keyof Subscription)[]>;

export type FeatureName = keyof typeof FEATURES;

export function useSubscription(teamId?: string | null) {
  const userId = app.user?.id;
  const config = useConfig();
  const cloudMode = config?.cloudMode || false;
  const enabled = cloudMode && !!userId;
  const { data, isLoading, error } = useResource<Subscription>(
    '/auth/subscription',
    teamId ? { teamId } : {},
    {
      enabled,
      // Cached data is reused when a page mounts, for as long as it is kept.
      staleTime: 5 * 60 * 1000,
    },
  );

  // Not a default in the pattern above: re-runes writes the import as a call (finding U-6).
  const subscription = data ?? DEFAULT_SUBSCRIPTION;

  // Returning to the tab asks again, also for a fresh answer, so a plan change made in another tab
  // (the upgrade button opens billing in a new tab) shows up. `refetchOnFocus` of torioki asks only
  // for a stale one (finding U-19).
  $effect(() => {
    if (!enabled) {
      return;
    }

    const refresh = () => {
      if (!document.hidden) {
        void api.invalidate({ exact: '/auth/subscription' });
      }
    };

    // Both: another window can have the change while this one stays visible.
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);

    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  });

  function hasFeature(feature: FeatureName): boolean {
    if (!cloudMode || subscription.isNoBilling) {
      return true;
    }

    return FEATURES[feature].some(plan => !!subscription[plan]);
  }

  return {
    ...subscription,
    cloudMode,
    hasFeature,
    isLoading,
    error,
  };
}
