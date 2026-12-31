import { act, cleanup } from '@testing-library/react';
import { type ReactNode, useEffect } from 'react';
import { vi } from 'vitest';
import { ConfigContext } from '@/components/hooks/useConfig';
import { AUTH_TOKEN } from '@/lib/constants';
import { Client } from './caching';
import { render } from './render';

// A server that counts, a clock that is moved by hand, and a component that writes down each render.

interface Call {
  method: string;
  url: string;
  headers: Headers;
  body?: string;
  aborted: boolean;
  answer: (data?: unknown, status?: number) => void;
}

export const server = {
  calls: [] as Call[],
  /** An answer waits for `calls[i].answer()`. */
  hold: false,
  fail: false,
  /** `undefined`: a new object with a number that counts up. */
  data: undefined as unknown,
  count: 0,
};

/** The requests since the last `forget()`: `/path?query`. */
export const requests = (method = 'GET') =>
  server.calls.filter(call => call.method === method).map(call => call.url);
export const forget = () => {
  server.calls = [];
};

const setImmediateReal = setImmediate;

async function answer(input: Request | string, init: RequestInit = {}) {
  const request = typeof input === 'string' ? undefined : input;
  const url = new URL(request?.url ?? (input as string), window.location.origin);
  const signal = init.signal ?? request?.signal;
  let settle: (response: Response) => void;
  const response = new Promise<Response>((resolve, reject) => {
    settle = resolve;
    signal?.addEventListener('abort', () => {
      call.aborted = true;
      reject(signal.reason);
    });
  });
  const call: Call = {
    method: request?.method ?? init.method ?? 'GET',
    url: `${url.pathname.replace(/^\/api/, '')}${url.search}`,
    headers: new Headers(init.headers ?? request?.headers),
    aborted: false,
    answer: (data = server.data ?? { n: ++server.count }, status = server.fail ? 500 : 200) =>
      settle(
        Response.json(status < 400 ? data : { error: { message: 'Broken', code: 'b', status } }, {
          status,
        }),
      ),
  };
  server.calls.push(call);
  if (!server.hold) {
    call.answer();
  }
  return response;
}

// It never goes back, or what a test kept would be fresh in the next one.
let clock = Date.parse('2026-03-02T10:00:00Z');

export function start() {
  // Not `setImmediate` and `MessageChannel`: `settle` waits with the real ones.
  vi.useFakeTimers({
    now: clock,
    toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  });
  Object.assign(server, { calls: [], hold: false, fail: false, data: undefined, count: 0 });
  vi.stubGlobal('fetch', answer);
  localStorage.setItem(AUTH_TOKEN, JSON.stringify('token'));
}

export async function stop() {
  for (const call of server.calls) {
    call.answer();
  }
  await settle();
  cleanup();
  setHidden(false);
  await go(20 * 60_000); // nothing of one test is kept for the next
  clock = Date.now() + 60 * 60_000;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
}

/** Lets what is under way end. It takes 20 ms of the clock. */
export const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(1);
      await new Promise(resolve => setImmediateReal(resolve));
    }
  });

/** Moves the clock, and lets what that started end. */
export async function go(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
  await settle();
}

export interface Seen {
  n?: number;
  loading?: boolean;
  fetching?: boolean;
  error?: string;
  data?: any;
}

/** A component that calls `hook` and writes down what each render got. */
export function probe(hook: () => any) {
  const seen: Seen[] = [];

  // biome-ignore lint/correctness/noComponentHookFactories: one component for each hook a test reads
  function Probe() {
    const { data, isLoading, isFetching, error } = hook() ?? {};
    const now = {
      data,
      n: data?.n,
      loading: !!isLoading,
      fetching: !!isFetching,
      error: error?.message,
    };
    // What is on the screen, not a render that React threw away.
    useEffect(() => {
      seen.push(now);
    });
    return null;
  }

  return {
    Probe,
    seen,
    get last() {
      return seen[seen.length - 1];
    },
    /** The numbers that were shown one after another, `-` where there was nothing. */
    get shown() {
      return seen
        .map(s => String(s.n ?? '-'))
        .filter((v, i, all) => v !== all[i - 1])
        .join(' ');
    },
    forget: () => {
      seen.length = 0;
    },
  };
}

/** The app with some pages, of which `show` puts others on the screen. The client stays. */
export async function open(ui: ReactNode, { cloud = false, route = '/' } = {}) {
  const page = (children: ReactNode) => (
    <ConfigContext.Provider value={{ cloudMode: cloud } as any}>
      <Client>{children}</Client>
    </ConfigContext.Provider>
  );
  const view = render(page(ui) as any, { route });
  await settle();

  return {
    /** Without waiting: what the first render shows is in `seen`. */
    show: async (next: ReactNode) => {
      view.rerender(page(next) as any);
      await settle();
    },
    close: () => view.unmount(),
  };
}

export const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (hidden ? 'hidden' : 'visible'),
  });
};

/** The user goes to another tab for `ms` and comes back: the events a browser sends, in its order. */
export async function leaveTab(ms = 1000) {
  await act(async () => {
    setHidden(true);
    window.dispatchEvent(new Event('blur'));
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
  await go(ms);
  await act(async () => {
    setHidden(false);
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    window.dispatchEvent(new Event('focus'));
  });
  await settle();
}

export async function reconnect(ms = 1000) {
  await act(async () => {
    window.dispatchEvent(new Event('offline'));
  });
  await go(ms);
  await act(async () => {
    window.dispatchEvent(new Event('online'));
  });
  await settle();
}
