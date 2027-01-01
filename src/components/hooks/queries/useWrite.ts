import { useFactory } from '@re-runes/react';
import { useEffect, useRef } from 'react';
import { type ApiError, action } from '@/lib/api.rune';
import { waitForConnection } from '@/lib/online';

/**
 * An `action` whose `run` ends as the write did: with its answer, or with a rejection. That is
 * `run(input, { throw: true })` of torioki: without it `run` gives `undefined` for a failure, and
 * `error` is of the run that was started last (findings U-13 and U-26). A write that is made without
 * a connection waits for it, as a mutation of TanStack Query did.
 */
export function useWrite<In, Out>(send: (input: In) => Promise<Out>) {
  const write = useFactory(() =>
    action(async (input: In) => {
      await waitForConnection();

      return send(input);
    }),
  );

  // The callbacks of one call are dropped once its component is gone, as TanStack Query dropped them: a
  // closed dialog must not move the user when the answer comes (attack B1-1).
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;

    return () => {
      gone.current = true;
    };
  }, []);

  const run = (input: In) => write.run(input, { throw: true }) as Promise<Out>;

  return { run, mounted: () => !gone.current, pending: write.pending, error: (write.error ?? null) as ApiError | null };
}
