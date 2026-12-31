// A component that a sibling hides under Suspense: useResource, a bare `resource` of torioki through useFactory,
// and a plain useEffect as the control. Each prints what is on the screen over time.
import { useFactory } from '@re-runes/react';
import { Suspense, use, useEffect, useState } from 'react';
import { afterEach, beforeEach, test, vi } from 'vitest';
import { useResource } from '@/components/hooks/useResource';
import { resource } from '@/lib/api.rune';
import { AUTH_TOKEN } from '@/lib/constants';
import { createRoot } from 'react-dom/client';

const calls: string[] = [];
const wait = (ms = 60) => new Promise<void>(resolve => setTimeout(resolve, ms));
// A root of its own and no `act`: with `act` a retry of Suspense never came, for a plain component too.
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = false;
function render(node: any) {
  const box = document.body.appendChild(document.createElement('div'));
  const root = createRoot(box);
  root.render(node);
  return { rerender: (next: any) => root.render(next), unmount: () => { root.unmount(); box.remove(); } };
}
beforeEach(() => {
  calls.length = 0;
  localStorage.setItem(AUTH_TOKEN, JSON.stringify('token'));
  vi.stubGlobal('fetch', async (request: Request) => {
    calls.push(new URL(request.url).pathname);
    await new Promise(resolve => setTimeout(resolve, 10));
    return Response.json({ id: calls.at(-1) });
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

function Hook({ path }: { path: string }) {
  const { data, isLoading } = useResource(path);
  return <p>{isLoading ? 'loading' : 'idle'} {data?.id}</p>;
}
function Bare({ path }: { path: string }) {
  const one = useFactory(() => resource<any>(() => path));
  return <p>{one.loading ? 'loading' : 'idle'} {one.current?.id}{one.error ? String(one.error) : ''}</p>;
}
function Plain({ path }: { path: string }) {
  const [id, setId] = useState('');
  useEffect(() => { fetch(new Request(`http://localhost/api${path}`)).then(r => r.json()).then(d => setId(d.id)); }, [path]);
  return <p>{id ? 'idle' : 'loading'} {id}</p>;
}
function Slow({ on }: { on?: Promise<unknown> }) {
  if (on) use(on);
  return <i>slow</i>;
}
for (const [name, Part] of Object.entries({ Hook, Bare, Plain })) {
  test(name, async () => {
    const out: string[] = [];
    const see = (when: string) => out.push(`${when}: ${document.body.innerHTML.replace(/<\/?div[^>]*>/g, '')} asked ${calls.length}`);
    let done = () => {};
    const on = new Promise<void>(r => { done = r; });
    const App = ({ path, on }: any) => <Suspense fallback={<b>wait</b>}><Part path={path} /><Slow on={on} /></Suspense>;
    // at the mount
    const one = render(<App path={`/${name}/m`} on={on} />); await wait(); see('mount, waiting');
    done(); await wait(700); see('mount, 700 ms after');
    await wait(1500); see('mount, 2200 ms after');
    one.unmount(); calls.length = 0;
    // while shown, with and without another path
    for (const next of ['a', 'b']) {
      let end = () => {};
      const again = new Promise<void>(r => { end = r; });
      const two = render(<App path={`/${name}/a`} />); await wait(); see('shown');
      two.rerender(<App path={`/${name}/${next}`} on={again} />); await wait(); see(`hidden, ${next}`);
      end(); await wait(700); see('700 ms after');
      await wait(1500); see('2200 ms after');
      two.unmount();
    }
    (await import('node:fs')).appendFileSync(process.env.OUT ?? 'nul', `${name}\n${out.join('\n')}\n`);
  }, 20000);
}
