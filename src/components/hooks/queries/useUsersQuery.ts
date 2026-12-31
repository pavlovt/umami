import { usePagedResource } from '../usePagedResource';

export function useUsersQuery() {
  return usePagedResource('/admin/users', null, { tags: ['users'] });
}
