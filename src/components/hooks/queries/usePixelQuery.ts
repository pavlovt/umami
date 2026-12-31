import { useResource } from '../useResource';

export function usePixelQuery(pixelId?: string) {
  return useResource(`/pixels/${pixelId}`, null, {
    enabled: !!pixelId,
    tags: [`pixel:${pixelId}`],
  });
}
