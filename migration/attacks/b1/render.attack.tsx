// Transitions, Suspense, StrictMode and unmounts around the data hooks of the port.
// npx vitest run -c migration/attacks/b1/vitest.config.ts

import { act, cleanup } from '@testing-library/react';
import { StrictMode, Suspense, startTransition, use, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useUpdateAction } from '@/components/hooks/queries/useUpdateAction';
import { useResource } from '@/components/hooks/useResource';
import { AUTH_TOKEN } from '@/lib/constants';
import { render, screen } from '@/test/render';
import { store } from './store.rune';

const calls: Request[] = [];
const count = (part: string) => calls.filter(r => r.url.includes(part)).length;
const wait = (ms = 60) => act(() => new Promise<void>(resolve => setTimeout(resolve, ms)));
const text = (id = 'probe') => screen.queryByTestId(id)?.textContent;
let delay = 10;

beforeEach(() => {
  calls.length = 0;
  delay = 10;
  localStorage.setItem(AUTH_TOKEN, JSON.stringify('token'));
  vi.stubGlobal('fetch', async (request: Request) => {
    calls.push(request);
    await new Promise((resolve, reject) => {
      setTimeout(resolve, delay);
      request.signal.addEventListener('abort', () => reject(request.signal.reason));
    });
    return Response.json({ id: new URL(request.url).pathname.split('/').pop() });
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function Probe({ path, keep = false, interval }: { path: string; keep?: boolean; interval?: number }) {
  const { data, isLoading } = useResource(path, null, { keepPrevious: keep, refetchInterval: interval });
  return <div data-test="probe">{isLoading ? 'loading' : ''}{data?.id ?? ''}</div>;
}
function Slow({ on }: { on?: Promise<unknown> }) {
  if (on) use(on);
  return <i data-test="slow">slow</i>;
}
const later = () => { let done = () => {}; const on = new Promise<void>(r => { done = r; }); return { on, done }; };

function Reader({ id }: { id: string }) {
  const end = performance.now() + 15; while (performance.now() < end);
  return <span data-test={id}>{store.n}</span>;
}

test('StrictMode: one request at the mount, answer shown', async () => {
  render(<StrictMode><Probe path="/s/one" /></StrictMode>);
  await wait();
  expect([text(), count('/s/one')]).toEqual(['one', 1]);
});
test('StrictMode: a timer asks once a tick', async () => {
  render(<StrictMode><Probe path="/s/tick" interval={100} /></StrictMode>);
  await wait(390);
  expect(count('/s/tick')).toBeGreaterThanOrEqual(3);
  expect(count('/s/tick')).toBeLessThanOrEqual(4);
});
// Suspense is in suspense.attack.tsx: with `act` a retry never comes, for a plain component too.
test('transition: the old answer stays until the new render commits', async () => {
  let set = (_: any) => {};
  function App() {
    const [s, setS] = useState<{ path: string; on?: Promise<unknown> }>({ path: '/t/a' });
    set = setS;
    return <Suspense fallback={<b>wait</b>}><Probe path={s.path} keep /><Slow on={s.on} /></Suspense>;
  }
  render(<App />); await wait();
  const { on, done } = later();
  await act(async () => startTransition(() => set({ path: '/t/b', on }))); await wait();
  const during = [text(), count('/t/b')];
  // and then another path before the first transition has ended
  await act(async () => startTransition(() => set({ path: '/t/c' }))); await wait();
  done(); await wait(500); // React holds a reveal back for up to 300 ms
  expect([during, text(), count('/t/b'), count('/t/c')]).toEqual([['a', 0], 'c', 0, 1]);
});
test('transition: state of a rune file does not tear between two readers', async () => {
  const seen: string[] = [];
  let set = () => {};
  function App() {
    const [urgent, setUrgent] = useState(0);
    set = () => setUrgent(u => u + 1);
    return <div>{urgent}<Reader id="r1" /><Reader id="r2" /><Reader id="r3" /></div>;
  }
  render(<App />);
  const look = new MutationObserver(() => seen.push([text('r1'), text('r2'), text('r3')].join()));
  look.observe(document.body, { subtree: true, childList: true, characterData: true });
  await act(async () => { startTransition(() => { store.n = 1; }); set(); });
  await wait(100);
  look.disconnect();
  expect(seen.filter(s => new Set(s.split(',')).size > 1)).toEqual([]);
  expect(text('r1')).toBe('1');
});
test('unmount while a GET is under way: aborted, and asked again by the next one', async () => {
  delay = 80;
  const one = render(<Probe path="/g/x" />); await wait(20);
  one.unmount(); await wait(20);
  const aborted = calls[0].signal.aborted;
  render(<Probe path="/g/x" />); await wait(150);
  expect([aborted, text()]).toEqual([true, 'x']);
});
test('unmount while a write is under way: the promise ends, its onSuccess is not called (as in TanStack Query)', async () => {
  delay = 60;
  const onSuccess = vi.fn(); let ended = '';
  function W() {
    const { mutateAsync } = useUpdateAction('/w/x');
    return <button data-test="b" onClick={() => mutateAsync({}, { onSuccess }).then(() => { ended = 'ok'; }, () => { ended = 'failed'; })}>go</button>;
  }
  const one = render(<W />);
  await act(async () => screen.getByTestId('b').click()); await wait(10);
  one.unmount(); await wait(120);
  expect([ended, onSuccess.mock.calls.length]).toEqual(['ok', 0]);
});

