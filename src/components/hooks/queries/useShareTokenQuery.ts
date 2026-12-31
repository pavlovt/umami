import { useEffect } from 'react';
import { app, setShareData } from '@/store/app.rune';
import { useApi } from '../useApi';

export function useShareTokenQuery(slug: string) {
  'use no memo';
  const { get, useQuery } = useApi();
  const shareId = app.share?.shareId;
  const shareToken = app.shareToken?.token;
  const query = useQuery({
    queryKey: ['share', slug],
    queryFn: async () => get(`/share/${slug}`),
  });

  useEffect(() => {
    if (
      query.data?.token &&
      (shareId !== query.data.shareId || shareToken !== query.data.token)
    ) {
      setShareData(query.data, { token: query.data.token });
    }
  }, [query.data, shareId, shareToken]);

  return { share: query.data, ...query };
}
