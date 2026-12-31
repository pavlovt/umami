import { useEffect } from 'react';
import { app, setShareData } from '@/store/app.rune';
import { useResource } from '../useResource';

export function useShareTokenQuery(slug: string) {
  const shareId = app.share?.shareId;
  const shareToken = app.shareToken?.token;

  const query = useResource(`/share/${slug}`);

  useEffect(() => {
    if (query.data?.token && (shareId !== query.data.shareId || shareToken !== query.data.token)) {
      setShareData(query.data, { token: query.data.token });
    }
  }, [query.data, shareId, shareToken]);

  return { share: query.data, ...query };
}
