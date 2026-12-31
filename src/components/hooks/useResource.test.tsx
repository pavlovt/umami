import { act } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api } from '@/lib/api.rune';
import { AUTH_TOKEN } from '@/lib/constants';
import { buildPath } from '@/lib/url';
import { setUser } from '@/store/app.rune';
import { touch } from '@/store/modified.rune';
import { render, screen, waitFor } from '@/test/render';
import { useDeleteAction } from './queries/useDeleteAction';
import { useUpdateAction } from './queries/useUpdateAction';
import { ConfigContext } from './useConfig';
import { usePagedResource } from './usePagedResource';
import { type ResourceOptions, useResource } from './useResource';
import { useSubscription } from './useSubscription';

// What the data hooks on torioki have to keep of `useApi().useQuery` and the QueryClient of the app
// (`MIGRATION.md`, "U3: the pattern"). Each test has paths of its own: the client is one for the file.

const fetchMock = vi.fn<(input: Request, init?: RequestInit) => Promise<Response>>();
const bodies: unknown[] = [];
let seen: string[] = [];

function requests(method = 'GET') {
  return fetchMock.mock.calls
    .map(([request]) => request)
    .filter(request => request.method === method)
    .map(request => request.url.replace(`${window.location.origin}/api`, ''));
}

const wait = (ms = 40) => act(() => new Promise<void>(resolve => setTimeout(resolve, ms)));
const shown = () => screen.getByTestId('probe').textContent;

beforeEach(() => {
  seen = [];
  bodies.length = 0;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async request => {
    const { pathname } = new URL(request.url);

    if (request.method !== 'GET') {
      bodies.push(await request.clone().text());
    }

    if (pathname.includes('fail')) {
      return Response.json(
        { error: { message: 'Not allowed', code: 'forbidden', status: 403 } },
        { status: 403 },
      );
    }

    return Response.json({ id: pathname.split('/').pop(), n: fetchMock.mock.calls.length });
  });
  vi.stubGlobal('fetch', fetchMock);
  localStorage.setItem(AUTH_TOKEN, JSON.stringify('token'));
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function Probe({
  path,
  params,
  options,
}: {
  path: string;
  params?: object;
  options?: ResourceOptions;
}) {
  const { data, isLoading, isFetching, error } = useResource<{ id: string; n: number }>(
    path,
    params,
    options,
  );
  seen.push(`${path.split('/').pop()}:${data?.id ?? '-'}:${isLoading}:${isFetching}`);

  return (
    <p data-test="probe">
      {error
        ? `error ${error.message} ${error.code} ${error.status}`
        : data
          ? `${data.id}#${data.n}`
          : isLoading
            ? 'loading'
            : 'none'}
    </p>
  );
}

function PagedProbe({ path, params }: { path: string; params?: object }) {
  const { data } = usePagedResource(path, params);

  return <p data-test="probe">{data ? 'loaded' : 'loading'}</p>;
}

test('it asks for what get(path, params) of useApi asked for, with the query string of the app', async () => {
  const params = { ids: [1, 2], none: undefined, nothing: null, bad: Number.NaN, text: 'a b' };

  render(<Probe path="/t1/a" params={params} />);

  await waitFor(() => expect(shown()).toBe('a#1'));
  expect(requests()).toEqual([buildPath('/t1/a', params)]);
  expect(requests()).toEqual(['/t1/a?ids=1%2C2&text=a+b']);
  expect(fetchMock.mock.calls[0][0].headers.get('authorization')).toBe('Bearer token');
  // No answer yet: loading. Then the data, and no request behind it.
  expect(seen[0]).toBe('a:-:true:true');
  expect(seen.at(-1)).toBe('a:a:false:false');
});

test('other values ask for the other address, nothing of the one before is shown under them, and an answer is fresh for 60 s', async () => {
  const view = render(<Probe path="/t2/a" />);
  await waitFor(() => expect(shown()).toBe('a#1'));

  view.rerender(<Probe path="/t2/b" />);
  await waitFor(() => expect(shown()).toBe('b#2'));

  view.rerender(<Probe path="/t2/a" />);
  await waitFor(() => expect(shown()).toBe('a#1'));
  await wait();

  expect(requests()).toEqual(['/t2/a', '/t2/b']);
  // Never the data of one address in a render of the other.
  expect(seen.filter(line => /^a:b|^b:a/.test(line))).toEqual([]);
  expect(seen).toContain('b:-:true:true');
});

test('a component that comes later shows a fresh answer without a request', async () => {
  const first = render(<Probe path="/t3/a" />);
  await waitFor(() => expect(shown()).toBe('a#1'));
  first.unmount();

  render(<Probe path="/t3/a" />);
  await waitFor(() => expect(shown()).toBe('a#1'));
  await wait();

  expect(requests()).toEqual(['/t3/a']);
});

test('keepPrevious shows the answer before while the next one loads', async () => {
  const view = render(<Probe path="/t4/a" options={{ keepPrevious: true }} />);
  await waitFor(() => expect(shown()).toBe('a#1'));

  view.rerender(<Probe path="/t4/b" options={{ keepPrevious: true }} />);
  await waitFor(() => expect(shown()).toBe('b#2'));

  // The data of `a` under `b`, fetching and not loading; never without data.
  expect(seen).toContain('b:a:false:true');
  expect(seen.filter(line => line.startsWith('b:-'))).toEqual([]);
});

test('enabled: false asks for nothing and is not loading; true asks; false again keeps what is shown', async () => {
  const view = render(<Probe path="/t5/a" options={{ enabled: false }} />);
  await wait();

  expect(requests()).toEqual([]);
  expect(shown()).toBe('none');
  expect(seen.every(line => line === 'a:-:false:false')).toBe(true);

  view.rerender(<Probe path="/t5/a" options={{ enabled: true }} />);
  await waitFor(() => expect(shown()).toBe('a#1'));

  view.rerender(<Probe path="/t5/a" options={{ enabled: false }} />);
  await wait();

  expect(shown()).toBe('a#1');
  expect(requests()).toEqual(['/t5/a']);
});

test('a failure is asked once and gives the error of the API with its code and status', async () => {
  render(<Probe path="/t6/fail" />);

  await waitFor(() => expect(shown()).toBe('error Not allowed forbidden 403'));
  await wait();

  expect(requests()).toEqual(['/t6/fail']);
  expect(seen.at(-1)).toBe('fail:-:false:false');
});

test('touch(key) asks again for the answers that have the key as a tag, and for no other', async () => {
  render(<Probe path="/t7/a" options={{ tags: ['t7'] }} />);
  await waitFor(() => expect(shown()).toBe('a#1'));

  act(() => touch('t7-other'));
  await wait();
  expect(requests()).toEqual(['/t7/a']);

  act(() => touch('t7'));
  await waitFor(() => expect(shown()).toBe('a#2'));
  expect(requests()).toEqual(['/t7/a', '/t7/a']);
});

test('a write through the client asks again for what is at its path, and a touch after it does not ask twice', async () => {
  render(<Probe path="/t8/a" options={{ tags: ['t8'] }} />);
  await waitFor(() => expect(shown()).toBe('a#1'));

  await act(async () => {
    await api.post('/t8/a', { name: 'x' });
    touch('t8');
  });
  await waitFor(() => expect(shown()).toBe('a#3'));
  await wait();

  expect(requests()).toEqual(['/t8/a', '/t8/a']);
});

test('refetchInterval asks again by itself, also while the answer is fresh', async () => {
  render(<Probe path="/t9/a" options={{ refetchInterval: 50 }} />);
  await waitFor(() => expect(shown()).toBe('a#1'));

  await waitFor(() => expect(requests().length).toBeGreaterThanOrEqual(3), { timeout: 2000 });
  expect(shown()).not.toBe('a#1');
});

/** Answers after `ms`, unless the request is aborted first: then it counts as `aborted`. */
function answerAfter(ms: number) {
  const count = { sent: 0, aborted: 0 };

  fetchMock.mockImplementation((request, init) => {
    const signal = init?.signal ?? request.signal;
    count.sent++;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => resolve(Response.json({ id: 'slow', n: fetchMock.mock.calls.length })),
        ms,
      );
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        count.aborted++;
        reject(signal.reason);
      });
    });
  });

  return count;
}

test('an answer slower than the refetchInterval is shown: the next tick does not abort its request', async () => {
  const count = answerAfter(150);

  render(<Probe path="/t15/a" options={{ refetchInterval: 60 }} />);
  await waitFor(() => expect(shown()).toMatch(/^slow#/));
  await waitFor(() => expect(count.sent).toBe(3), { timeout: 2000 });

  expect(count.aborted).toBe(0);
});

test('ten components with one refetchInterval send one request for each tick', async () => {
  const count = answerAfter(30);
  const many = Array.from({ length: 10 }, (_, index) => index);

  render(
    <div>
      {many.map(index => (
        <Probe key={index} path="/t16/a" options={{ refetchInterval: 300 }} />
      ))}
    </div>,
  );
  await wait(150);
  expect(count).toEqual({ sent: 1, aborted: 0 });

  // One tick is at about 330 ms, the one after it at about 660 ms.
  await wait(350);
  expect(count).toEqual({ sent: 2, aborted: 0 });
  expect(screen.getAllByTestId('probe').map(probe => probe.textContent)).toEqual(
    many.map(() => 'slow#2'),
  );
});

const connection = (type: 'online' | 'offline') =>
  act(() => {
    window.dispatchEvent(new Event(type));
  });

test('a request that failed is sent again when the connection is back, and not when the tab is shown', async () => {
  fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')));

  render(
    <>
      <Probe path="/t17/a" />
      <Probe path="/t17/a" />
    </>,
  );
  await waitFor(() =>
    expect(screen.getAllByTestId('probe')[0].textContent).toContain('Failed to fetch'),
  );

  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait();
  expect(requests()).toEqual(['/t17/a']);

  connection('online');
  await waitFor(() => expect(screen.getAllByTestId('probe')[1].textContent).toBe('a#2'));
  await wait();
  expect(requests()).toEqual(['/t17/a', '/t17/a']);
});

test('the connection is back: a stale answer is asked for again, a fresh or a disabled one is not', async () => {
  render(
    <>
      <Probe path="/t18/fresh" />
      <Probe path="/t18/stale" options={{ staleTime: 20 }} />
      <Probe path="/t18/focus" options={{ staleTime: 20, refetchOnFocus: true }} />
      <Probe path="/t18/off" options={{ enabled: false }} />
    </>,
  );
  await wait();
  expect(requests().sort()).toEqual(['/t18/focus', '/t18/fresh', '/t18/stale']);
  seen = [];

  connection('online');
  await wait();

  expect(requests().slice(3).sort()).toEqual(['/t18/focus', '/t18/stale']);
  // Nothing loads in the component with the fresh answer.
  expect(seen.filter(line => line.startsWith('fresh:') && line.endsWith(':true'))).toEqual([]);
});

test('without a connection a request waits, also a write, and goes on when it is back', async () => {
  let answer: unknown;
  connection('offline');

  try {
    render(
      <>
        <Probe path="/t19/a" />
        <Writer path="/t19/things" />
      </>,
    );
    await act(async () => {
      void update.mutateAsync({ name: 'x' }).then(given => {
        answer = given;
      });
    });
    await wait();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getAllByTestId('probe').map(probe => probe.textContent)).toEqual([
      'loading',
      'pending',
    ]);
  } finally {
    connection('online');
  }

  await waitFor(() => expect(screen.getAllByTestId('probe')[0].textContent).toMatch(/^a#/));
  await waitFor(() => expect(answer).toMatchObject({ id: 'things' }));
  expect(requests()).toEqual(['/t19/a']);
  expect(requests('POST')).toEqual(['/t19/things']);
});

test('a component that goes while its request waits for the connection sends nothing', async () => {
  connection('offline');
  const view = render(<Probe path="/t21/a" />);
  await wait();
  view.unmount();
  await wait();
  connection('online');
  await wait();

  expect(fetchMock).not.toHaveBeenCalled();
});

test('a paged list sends the page, the search and the order of the URL before its own parameters', async () => {
  render(<PagedProbe path="/t10/list" params={{ pageSize: 20 }} />, {
    route: '/websites?page=2&search=shop&orderBy=name&sortDescending=true',
  });

  await waitFor(() => expect(shown()).toBe('loaded'));
  expect(requests()).toEqual([
    '/t10/list?page=2&search=shop&orderBy=name&sortDescending=true&pageSize=20',
  ]);
});

let update: ReturnType<typeof useUpdateAction>;
let remove: ReturnType<typeof useDeleteAction>;

function Writer({ path, params }: { path: string; params?: Record<string, any> }) {
  update = useUpdateAction(path, params);
  remove = useDeleteAction(path, params);

  return (
    <p data-test="probe">
      {update.isPending || remove.isPending ? 'pending' : (update.error?.message ?? 'idle')}
    </p>
  );
}

test('useUpdateAction posts the data with its parameters and gives the answer', async () => {
  render(<Writer path="/t11/things" params={{ teamId: 'team' }} />);
  const onSuccess = vi.fn();
  let answer: unknown;

  await act(async () => {
    answer = await update.mutateAsync({ name: 'x' }, { onSuccess });
  });

  expect(requests('POST')).toEqual(['/t11/things']);
  expect(bodies).toEqual([JSON.stringify({ name: 'x', teamId: 'team' })]);
  expect(answer).toEqual({ id: 'things', n: 1 });
  expect(onSuccess).toHaveBeenCalledWith(answer);
  expect(shown()).toBe('idle');
  expect(update.error).toBeNull();
});

test('a failed write rejects with the error of the API, shows it, and does not call onSuccess', async () => {
  render(<Writer path="/t12/fail" />);
  const onSuccess = vi.fn();
  let thrown: any;

  await act(async () => {
    thrown = await update.mutateAsync({ name: 'x' }, { onSuccess }).catch(error => error);
  });

  expect(thrown).toBeInstanceOf(Error);
  expect(thrown).toMatchObject({ message: 'Not allowed', code: 'forbidden', status: 403 });
  expect(onSuccess).not.toHaveBeenCalled();
  expect(shown()).toBe('Not allowed');
  expect(requests('POST')).toEqual(['/t12/fail']);
});

test.each([
  ['the first fails, the second succeeds', 'fail', 'ok'],
  ['the first succeeds, the second fails', 'ok', 'fail'],
])('two writes at once each get their own outcome: %s', async (_, first, second) => {
  // The one that was started first ends last.
  fetchMock.mockImplementation(async request => {
    const { name } = await request.clone().json();
    await new Promise(resolve => setTimeout(resolve, name === first ? 60 : 10));

    return name === 'fail'
      ? Response.json({ error: { message: 'Not allowed' } }, { status: 403 })
      : Response.json({ name });
  });
  render(<Writer path="/t22/things" />);
  const succeeded = vi.fn();
  const failed = vi.fn();
  const save = (name: string) =>
    update
      .mutateAsync({ name }, { onSuccess: succeeded, onError: failed })
      .catch(error => error.message);
  let outcomes: unknown[] = [];

  await act(async () => {
    outcomes = await Promise.all([save(first), save(second)]);
  });

  const expected = { ok: { name: 'ok' }, fail: 'Not allowed' };
  expect(outcomes).toEqual([first, second].map(name => expected[name as keyof typeof expected]));
  expect(succeeded.mock.calls).toEqual([[{ name: 'ok' }]]);
  expect(failed).toHaveBeenCalledTimes(1);
});

test('a write drops nothing by itself: one touch after it is one request', async () => {
  render(
    <>
      <Probe path="/t23/a" options={{ tags: ['t23'] }} />
      <Probe path="/t23/a/below" />
      <Writer path="/t23/a" />
    </>,
  );
  await wait();

  await act(async () => {
    await update.mutateAsync({ name: 'x' });
  });
  await wait();
  expect(requests().sort()).toEqual(['/t23/a', '/t23/a/below']);

  act(() => touch('t23'));
  await wait();
  expect(requests().sort()).toEqual(['/t23/a', '/t23/a', '/t23/a/below']);
});

test('useDeleteAction sends a DELETE with its parameters in the query string', async () => {
  render(<Writer path="/t13/things/1" params={{ force: true, none: undefined }} />);
  const onSuccess = vi.fn();

  await act(async () => {
    await remove.mutateAsync(null, { onSuccess });
  });

  expect(requests('DELETE')).toEqual(['/t13/things/1?force=true']);
  expect(onSuccess).toHaveBeenCalledTimes(1);
});

test('a DELETE drops nothing by itself: what is shown at its path is not asked for again', async () => {
  render(
    <>
      <Probe path="/t14/things/1" />
      <Writer path="/t14/things/1" />
    </>,
  );
  await waitFor(() => expect(screen.getAllByTestId('probe')[0].textContent).toBe('1#1'));

  await act(async () => {
    await remove.mutateAsync();
  });
  await wait();

  expect(requests('DELETE')).toEqual(['/t14/things/1']);
  expect(requests()).toEqual(['/t14/things/1']);
});

test('refetchOnFocus asks again for a stale answer when the tab is shown again, and not for a fresh one', async () => {
  const showAgain = async () => {
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait();
  };
  const count = (path: string) => requests().filter(url => url === path).length;

  render(<Probe path="/t20/stale" options={{ refetchOnFocus: true, staleTime: 20 }} />);
  render(<Probe path="/t20/fresh" options={{ refetchOnFocus: true }} />);
  render(<Probe path="/t20/off" options={{ staleTime: 20 }} />);
  await wait();
  await showAgain();

  expect(count('/t20/stale')).toBe(2);
  expect(count('/t20/fresh')).toBe(1);
  expect(count('/t20/off')).toBe(1);
});

function PlaceholderProbe({ path }: { path: string }) {
  const { data, isPlaceholderData } = useResource<{ id: string }>(path, null, {
    keepPrevious: true,
    placeholder: true,
    tags: ['t-placeholder'],
  });
  seen.push(`${path.split('/').pop()}:${data?.id ?? '-'}:${isPlaceholderData}`);

  return <p data-test="probe">{data ? data.id : 'none'}</p>;
}

test('placeholder says that what is shown is the answer of the address before', async () => {
  const view = render(<PlaceholderProbe path="/t-ph/a" />);
  await waitFor(() => expect(shown()).toBe('a'));
  expect(seen).not.toContain('a:a:true');

  view.rerender(<PlaceholderProbe path="/t-ph/b" />);
  await waitFor(() => expect(shown()).toBe('b'));

  expect(seen).toContain('b:a:true');
  expect(seen).not.toContain('b:a:false');
  expect(seen.at(-1)).toBe('b:b:false');
});

function FocusProbe() {
  const { isLoading } = useSubscription('team-focus');

  return <p>{String(isLoading)}</p>;
}

test('the subscription is asked again when the tab is shown, though the answer is fresh', async () => {
  setUser({ id: 'user-1' });
  render(
    <ConfigContext.Provider value={{ cloudMode: true } as any}>
      <FocusProbe />
      <FocusProbe />
    </ConfigContext.Provider>,
  );
  await waitFor(() => expect(requests()).toHaveLength(1));
  await wait();

  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait();

  expect(requests()).toEqual(Array(2).fill('/auth/subscription?teamId=team-focus'));
  setUser(null as any);
});
