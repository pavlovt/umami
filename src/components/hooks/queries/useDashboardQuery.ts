import { type ResourceOptions, useResource } from '../useResource';

export function useDashboardQuery(options?: ResourceOptions) {
  return useResource('/dashboard', null, {
    keepPrevious: true,
    tags: ['dashboard'],
    ...options,
  });
}
