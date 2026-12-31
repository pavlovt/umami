import { createClient, ToriokiError } from 'torioki';
import { bind } from 'torioki/re-runes/react';
import type { ApiError } from '@/lib/api.rune';
import { fetchOnline } from '@/lib/online';

// As `httpGet` of `src/lib/fetch` with the check of `res.ok` the callers made: the `message` and the
// `code` of the answer's `error`, and its `status` or else the one of the response.
function toCloudError(error: unknown) {
  if (!(error instanceof ToriokiError) || error.kind !== 'http') {
    return (error as { cause?: unknown })?.cause ?? error;
  }

  const { message, code, status } = (error.data as { error?: ApiError })?.error || {};

  return Object.assign(new Error(message, { cause: error }), {
    code,
    status: status ?? error.status,
  }) as ApiError;
}

/**
 * The client of the Cloud app, which serves the dashboard on the same origin and authenticates a
 * request with its session: no token of the API and no headers of a share.
 */
export const cloud = createClient({
  headers: () => ({ accept: 'application/json', 'content-type': 'application/json' }),
  // No limit on the length of an answer that is kept, as for the client of the API.
  cache: { maxBodySize: Number.MAX_SAFE_INTEGER },
  fetch: fetchOnline,
  mapError: toCloudError,
});

export const { resource: cloudResource } = bind(cloud);
