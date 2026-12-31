import { useFactory } from '@re-runes/react';
import type { ToriokiError } from 'torioki';
import { type ApiError, action, api } from '@/lib/api.rune';

interface TwoFactorVerifyParams {
  partialToken: string;
  token?: string;
  backupCode?: string;
}

export function useTwoFactorVerifyMutation() {
  const write = useFactory(() =>
    action(({ partialToken, token, backupCode }: TwoFactorVerifyParams) =>
      api.post<{ token: string; user: any }>(
        '/2fa/verify',
        backupCode ? { backupCode } : { token },
        {
          // The app's own route, also when `API_URL` names another place for the rest.
          baseURL: `${process.env.basePath || ''}/api`,
          // The token of the half done login in place of the user's.
          headers: { authorization: `Bearer ${partialToken}` },
        },
      ),
    ),
  );

  async function mutateAsync(params: TwoFactorVerifyParams) {
    const answer = await write.run(params);

    // `run` never rejects: a failure is in `error` (finding U-13).
    if (write.error) {
      const error = write.error as ApiError;
      // The client's `ApiError` has no `lockedUntil`: it is read from the answer itself.
      const data = (error.cause as ToriokiError | undefined)?.data as any;

      throw Object.assign(error, { lockedUntil: data?.error?.lockedUntil });
    }

    return answer as { token: string; user: any };
  }

  return { mutateAsync, isPending: write.pending };
}
