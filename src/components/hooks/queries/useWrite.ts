import { useFactory } from '@re-runes/react';
import { type ApiError, action } from '@/lib/api.rune';
import { waitForConnection } from '@/lib/online';

interface Job<In, Out> {
  input: In;
  outcome?: { answer: Out } | { error: unknown };
}

/**
 * An `action` whose `run` ends as the write did: with its answer, or with a rejection. The `run` of
 * torioki never rejects (finding U-13), and `error` is of the run that was started last, so of two
 * writes at once each would take the outcome of the other (finding U-26). A write that is made
 * without a connection waits for it, as a mutation of TanStack Query did.
 */
export function useWrite<In, Out>(send: (input: In) => Promise<Out>) {
  const write = useFactory(() =>
    action(async (job: Job<In, Out>) => {
      try {
        await waitForConnection();
        job.outcome = { answer: await send(job.input) };
      } catch (error) {
        job.outcome = { error };
        throw error;
      }
    }),
  );

  async function run(input: In): Promise<Out> {
    // Not `typeof write.run` as its type: React Compiler takes the `run` in it for this function, and
    // the function is then `undefined` in some renders (finding U-29).
    const job: Job<In, Out> = { input };

    await write.run(job);

    const outcome = job.outcome as NonNullable<Job<In, Out>['outcome']>;

    if ('error' in outcome) {
      throw outcome.error;
    }

    return outcome.answer;
  }

  return { run, pending: write.pending, error: (write.error ?? null) as ApiError | null };
}
