// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { useDeleteAction } from './useDeleteAction';

vi.mock('@umami/react-zen', () => ({ useToast: () => ({ toast: vi.fn() }) }));

function answer() {
  return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
}

test.each([
  ['runs', false, 1],
  ['is dropped', true, 0],
])('onSuccess of a call %s (component gone: %s)', async (_name, unmounted, calls) => {
  let send!: (response: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => (send = resolve))));
  const onSuccess = vi.fn();
  const { result, unmount } = renderHook(() => useDeleteAction('/websites/w1'));

  const done = result.current.mutateAsync(null, { onSuccess });
  await vi.waitFor(() => expect(send).toBeDefined());
  if (unmounted) unmount();
  send(answer());
  await done;

  expect(onSuccess).toHaveBeenCalledTimes(calls);
  vi.unstubAllGlobals();
});
