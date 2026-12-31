import type { ToriokiError } from 'torioki';
import { type ApiError, api } from '@/lib/api.rune';
import { useWrite } from './useWrite';

interface TwoFactorVerifyParams {
  partialToken: string;
  token?: string;
  backupCode?: string;
}

export function useTwoFactorVerifyMutation() {
  const write = useWrite(({ partialToken, token, backupCode }: TwoFactorVerifyParams) =>
    api.post<{ token: string; user: any }>('/2fa/verify', backupCode ? { backupCode } : { token }, {
      // The app's own route, also when `API_URL` names another place for the rest.
      baseURL: `${process.env.basePath || ''}/api`,
      // The token of the half done login in place of the user's.
      headers: { authorization: `Bearer ${partialToken}` },
    }),
  );

  async function mutateAsync(params: TwoFactorVerifyParams) {
    try {
      return await write.run(params);
    } catch (thrown) {
      const error = thrown as ApiError;
      // The client's `ApiError` has no `lockedUntil`: it is read from the answer itself.
      const data = (error.cause as ToriokiError | undefined)?.data as any;

      throw Object.assign(error, { lockedUntil: data?.error?.lockedUntil });
    }
  }

  return { mutateAsync, isPending: write.pending };
}
