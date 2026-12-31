import { useApi } from '../useApi';
import { useModified } from '../useModified';

export function usePixelQuery(pixelId?: string) {
  'use no memo';
  const { get, useQuery } = useApi();
  const { modified } = useModified(`pixel:${pixelId}`);

  return useQuery({
    queryKey: ['pixel', { pixelId, modified }],
    queryFn: () => {
      return get(`/pixels/${pixelId}`);
    },
    enabled: !!pixelId,
  });
}
