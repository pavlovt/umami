import { useResource } from '../useResource';

export interface ApiKeyData {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export function useApiKeysQuery() {
  return useResource<ApiKeyData[]>('/me/api-keys', null, { tags: ['api-keys'] });
}
