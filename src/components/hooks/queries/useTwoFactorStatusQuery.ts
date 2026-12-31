import { useResource } from '../useResource';

export interface TwoFactorStatusData {
  isEnabled: boolean;
  isRequired: boolean;
  isConfigured: boolean;
  globalRequired: boolean;
  requiredReason: 'global' | 'user' | 'team' | null;
}

export function useTwoFactorStatusQuery(enabled: boolean) {
  return useResource<TwoFactorStatusData>('/2fa/status', null, {
    enabled,
    refetchOnFocus: true,
    tags: ['2fa-status'],
  });
}
