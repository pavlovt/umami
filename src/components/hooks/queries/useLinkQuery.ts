import { useResource } from '../useResource';

export function useLinkQuery(linkId?: string) {
  return useResource(`/links/${linkId}`, null, {
    enabled: !!linkId,
    tags: [`link:${linkId}`],
  });
}
