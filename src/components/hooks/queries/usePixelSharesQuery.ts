import { usePagedResource } from '../usePagedResource';
import type { ResourceOptions } from '../useResource';

export function usePixelSharesQuery({ pixelId }: { pixelId: string }, options?: ResourceOptions) {
  return usePagedResource(`/pixels/${pixelId}/shares`, null, { tags: ['shares'], ...options });
}
