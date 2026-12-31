// What the data hooks have on the screen, by address. TanStack Query kept an answer for as long as a
// component read it and for 5 minutes (`gcTime`) after the last one went, and gave an equal answer
// as the same object (`structuralSharing`). torioki counts its 5 minutes from when the answer was
// stored, and a query that comes later parses the answer anew (findings U-31 and U-33).

interface Shown {
  data: unknown;
  /** When the answer was stored, in milliseconds since 1970. */
  at: number | undefined;
  tags: readonly string[];
  readers: number;
  timer?: ReturnType<typeof setTimeout>;
}

/** For how long an answer is of use after the last component that showed it went: the `gcTime`. */
export const KEEP_TIME = 300_000;

const shown = new Map<string, Shown>();

/** What is on the screen for the key, or was within the last 5 minutes. */
export function shownData(key: string) {
  return shown.get(key)?.data;
}

/** When that answer was stored. */
export function shownAt(key: string) {
  return shown.get(key)?.at;
}

/** A component shows `data` for the key. Gives the function that says it does so no longer. */
export function showData(
  key: string,
  data: unknown,
  at: number | undefined,
  tags: readonly string[],
) {
  const before = shown.get(key);
  const entry: Shown = before ?? { data, at, tags, readers: 0 };

  clearTimeout(entry.timer);
  entry.timer = undefined;
  entry.data = data;
  entry.at = at;
  entry.tags = tags;
  entry.readers++;
  shown.set(key, entry);

  return () => {
    entry.readers--;

    if (entry.readers === 0 && shown.get(key) === entry) {
      entry.timer = setTimeout(() => {
        if (shown.get(key) === entry) {
          shown.delete(key);
        }
      }, KEEP_TIME);
    }
  };
}

/** `touch(tag)`: the key of the old query was another one from then on, so nothing of before is shown. */
export function forgetShown(tag: string) {
  for (const [key, entry] of shown) {
    if (entry.tags.includes(tag)) {
      clearTimeout(entry.timer);
      shown.delete(key);
    }
  }
}

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

/** As `replaceEqualDeep` of TanStack Query: `next`, with every part that says what `before` says taken from `before`. */
export function shareEqual<T>(before: unknown, next: T): T {
  if (before === next) {
    return next;
  }

  const list = Array.isArray(before) && Array.isArray(next);

  if (!list && !(isPlain(before) && isPlain(next))) {
    return next;
  }

  const a = before as Record<string, unknown>;
  const b = next as Record<string, unknown>;
  const keys = list
    ? Array.from({ length: (next as unknown[]).length }, (_, i) => String(i))
    : Object.keys(b);
  const size = list ? (before as unknown[]).length : Object.keys(a).length;
  const copy: Record<string, unknown> = list ? ([] as unknown as Record<string, unknown>) : {};
  let same = 0;

  for (const key of keys) {
    copy[key] = shareEqual(a[key], b[key]);

    if (copy[key] === a[key] && (a[key] !== undefined || Object.hasOwn(a, key))) {
      same++;
    }
  }

  return (size === keys.length && same === size ? before : copy) as T;
}

const shared = new WeakMap<object, unknown>();

/** `next` as the hooks give it: the object that is shown for the key already, when it says the same. */
export function sharedData<T>(key: string, next: T): T {
  if (typeof next !== 'object' || next === null) {
    return next;
  }

  if (!shared.has(next)) {
    shared.set(next, shareEqual(shownData(key), next));
  }

  return shared.get(next) as T;
}

/** Whether an answer stored at `storedAt` is given without a request. Not in a hook: it reads the clock. */
export function isFresh(storedAt: number | undefined, staleTime: number) {
  return storedAt !== undefined && Date.now() - storedAt < staleTime;
}
