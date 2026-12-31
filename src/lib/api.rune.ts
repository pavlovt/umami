import { createClient, ToriokiError } from 'torioki';
import { bind } from 'torioki/re-runes/react';
import { getApiUrl } from '@/lib/api-url';
import { getClientAuthToken } from '@/lib/client';
import { SHARE_CONTEXT_HEADER, SHARE_TOKEN_HEADER } from '@/lib/constants';
import { fetchOnline } from '@/lib/online';
import { app } from '@/store/app.rune';

/** What a failed call rejects with: the `error` of the API's answer, as `useApi` gives it. */
export interface ApiError extends Error {
  code?: string;
  status?: number;
}

// Where every route but the app's own is: `/api`, or `API_URL`.
const baseURL = getApiUrl('/').replace(/\/+$/, '');

// Read for each request: the token is replaced when the password changes, and a share page sets its
// token after the first render.
function getHeaders() {
  const share: { shareId?: string } | null = app.share;
  const shareToken = app.shareToken;
  const shareHeaders =
    share?.shareId && shareToken?.token
      ? { [SHARE_TOKEN_HEADER]: shareToken.token, [SHARE_CONTEXT_HEADER]: '1' }
      : {};

  return {
    accept: 'application/json',
    'content-type': 'application/json',
    authorization: `Bearer ${getClientAuthToken()}`,
    ...shareHeaders,
  };
}

// `getApiUrl` sends the app's own routes (`/auth/...`) to the app also when `API_URL` names another
// place for the rest. A client has one `baseURL`, so such a request is made again for its address.
async function toAppRoute({ request }: { request: Request }) {
  const base = new URL(baseURL, window.location.origin).href;

  if (!request.url.startsWith(`${base}/`)) {
    return;
  }

  const url = new URL(getApiUrl(request.url.slice(base.length)), window.location.origin).href;

  if (url === request.url) {
    return;
  }

  const { method, headers, signal, credentials, redirect, keepalive } = request;
  // Not `new Request(url, request)`: where a `Request` has no `body` to read, that sends none.
  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.arrayBuffer();

  return new Request(url, { method, headers, body, signal, credentials, redirect, keepalive });
}

// A failure keeps the shape it has with `src/lib/fetch` and `useApi`: an `Error` with the message,
// the `code` and the `status` of the answer's `error`, and what `fetch` or the parser threw as it is.
function toApiError(error: unknown) {
  if (!(error instanceof ToriokiError)) {
    return error;
  }

  if (error.kind !== 'http') {
    return error.cause ?? error;
  }

  if (typeof error.data === 'string') {
    // An answer that is not JSON: `res.json()` threw this.
    try {
      JSON.parse(error.data);
    } catch (parseError) {
      return parseError;
    }
  }

  const { message, code, status } = (error.data as { error?: ApiError })?.error || {};

  return Object.assign(new Error(message, { cause: error }), { code, status }) as ApiError;
}

/**
 * The client of the API. A path is joined to the API's address as `getApiUrl` does, each request
 * has the token of the user and the headers of a share, and a failure is an `ApiError`.
 */
export const api = createClient({
  baseURL,
  headers: getHeaders,
  // The answer of a share is another than the user's for the same address.
  // No limit on the length of an answer that is kept, as there was none: the events of a replay are
  // longer than the 2,000,000 characters of torioki.
  cache: { vary: [SHARE_TOKEN_HEADER], maxBodySize: Number.MAX_SAFE_INTEGER },
  // As `src/lib/fetch`: the browser asks the server each time. Not `cache: 'no-cache'` of the
  // client, which would also make every `staleTime` of a call void.
  fetch: fetchOnline,
  onRequest: process.env.apiUrl ? toAppRoute : undefined,
  mapError: toApiError,
});

export const { query, action, stream, resource } = bind(api);
