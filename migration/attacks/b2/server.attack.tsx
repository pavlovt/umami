// @ts-nocheck: an attack script, kept as it was run.
// @vitest-environment node
// The rune files on a server (no `document`): what a render may write, what stays for the next
// request, and whether a render asks for anything.
import { renderToString } from 'react-dom/server';
import { createClient } from 'torioki';
import { afterEach, expect, test, vi } from 'vitest';
import { useGlobalState } from '@/components/hooks/useGlobalState';
import { api, query } from '@/lib/api.rune';
import { app, setUser } from '@/store/app.rune';
import { dashboard, initialState, saveDashboard } from '@/store/dashboard.rune';
import { globalState } from '@/store/global.rune';
import { setWebsiteDateCompare, websites } from '@/store/websites.rune';

afterEach(() => vi.unstubAllGlobals());

const attempt = (fn: () => unknown) => {
  try {
    fn();
    return 'no error';
  } catch (e) {
    return (e as Error).message.slice(0, 200);
  }
};

function Settings() {
  return (
    <p>
      {app.locale} {app.dateRangeValue} {String(dashboard.current.limit)} {Object.keys(websites).length}
    </p>
  );
}

function Collapsed({ first }: { first: boolean }) {
  const [value] = useGlobalState('b2-collapsed', first);
  return <i>{String(value)}</i>;
}

test('there is no document here', () => {
  expect(typeof document).toBe('undefined');
  expect(typeof window).toBe('undefined');
});

test('a render shows the defaults', () => {
  expect(renderToString(<Settings />)).toContain('en-US');
  expect(dashboard.current.limit).toBe(initialState.limit);
});

test('the first value of a global key does not stay for the next request', () => {
  expect(renderToString(<Collapsed first={true} />)).toContain('true');
  expect(renderToString(<Collapsed first={false} />)).toContain('false');
  expect(globalState['b2-collapsed']).toBeUndefined();
});

test('a write while rendering', () => {
  const seen: Record<string, string> = {};
  function Writes() {
    seen.raw = attempt(() => setUser({ username: 'visitor one' }));
    seen.deep = attempt(() => setWebsiteDateCompare('site', 'prev'));
    seen.persisted = attempt(() => saveDashboard({ limit: 1 }));
    return null;
  }
  renderToString(<Writes />);
  const kept = { user: app.user, websites: { ...websites }, limit: dashboard.current.limit };
  console.log('write in a render on the server', JSON.stringify({ seen, kept }, null, 1));
  expect(kept).toEqual({ user: null, websites: {}, limit: initialState.limit });
});

test('a query read in a render on the server asks for nothing and keeps nothing', async () => {
  const fetched = vi.fn(async () => Response.json({ secret: 'one' }));
  vi.stubGlobal('fetch', fetched);
  const call = query(() => api.get('/me'));
  function Reads() {
    return <b>{JSON.stringify(call.data ?? null)}</b>;
  }
  const html = renderToString(<Reads />);
  await new Promise(r => setTimeout(r, 50));
  console.log('query on the server', html, 'fetches', fetched.mock.calls.length);
  expect(fetched).not.toHaveBeenCalled();
});

test('the client of the app cannot ask on a server (U-4)', async () => {
  await expect(api.get('/me')).rejects.toThrow('Invalid URL');
});

// As `api.rune.ts` makes its client, with an address that a server can ask.
test('an answer, kept or on its way, is not given to another visitor on the server', async () => {
  let n = 0;
  let user = 'one';
  const fetched = vi.fn(async (request: Request) => {
    const who = request.headers.get('authorization');
    await new Promise(r => setTimeout(r, 20));
    return Response.json({ n: ++n, who });
  });
  const client = createClient({
    baseURL: 'https://api.example.com',
    headers: () => ({ authorization: `Bearer ${user}` }),
    cache: { vary: ['x-umami-share-token'] },
    fetch: fetched as any,
  });
  const get = () => client.get('/me', { cache: { staleTime: 60_000 } } as any) as Promise<any>;

  const first = get();
  await new Promise(r => setTimeout(r, 1));
  user = 'two';
  const together = await Promise.all([first, get()]);
  const later = await get();
  console.log('two visitors on the server', JSON.stringify([...together, later]));
  expect(together.map(a => a.who)).toEqual(['Bearer one', 'Bearer two']);
  expect(later.who).toBe('Bearer two');
  expect(fetched).toHaveBeenCalledTimes(3);
});
