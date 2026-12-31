// As the `onlineManager` of TanStack Query: there is a connection until the browser says that it went.
// `navigator.onLine` is not asked, as it can be `false` where the server is reached.
let online = true;

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    online = true;
  });
  window.addEventListener('offline', () => {
    online = false;
  });
}

/**
 * What `networkMode: 'online'` of the QueryClient did: without a connection a request is not sent and
 * does not fail, it waits until the connection is back. `undefined` when there is nothing to wait for.
 * A `signal` that is aborted ends the wait with its reason.
 */
export function waitForConnection(signal?: AbortSignal | null): Promise<void> | undefined {
  if (online) {
    return;
  }

  return new Promise((resolve, reject) => {
    const settle = () => {
      window.removeEventListener('online', settle);
      signal?.removeEventListener('abort', settle);

      if (signal?.aborted) {
        reject(signal.reason);
      } else {
        resolve();
      }
    };

    if (signal?.aborted) {
      settle();
      return;
    }

    window.addEventListener('online', settle);
    signal?.addEventListener('abort', settle);
  });
}

/** `fetch` for a client of torioki: a GET waits for the connection, and the browser asks the server each time. */
export async function fetchOnline(input: Request, init?: RequestInit) {
  // A write waits in its helper (`useUpdateAction`): a bare `api.post` failed at once, and still does.
  if (input.method === 'GET') {
    await waitForConnection(init?.signal ?? input.signal);
  }

  return fetch(input, { ...init, cache: 'no-cache' });
}
