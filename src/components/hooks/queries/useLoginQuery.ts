import { app, setUser } from '@/store/app.rune';
import { useApi } from '../useApi';

export function useLoginQuery() {
  'use no memo';
  const { post, useQuery } = useApi();
  const user = app.user;

  const query = useQuery({
    queryKey: ['login'],
    queryFn: async () => {
      const data = await post('/auth/verify');

      setUser(data);

      return data;
    },
    enabled: !user,
  });

  return { user, setUser, ...query };
}
