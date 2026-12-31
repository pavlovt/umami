// What the data hooks have on the screen, by address. TanStack Query kept an answer for as long as a
// component read it and for 5 minutes (`gcTime`) after the last one went, and gave an equal answer
// as the same object (`structuralSharing`). torioki counts its 5 minutes from when the answer was
// stored, and a query that comes later parses the answer anew (findings U-31 and U-33).

interface Shown {
  data: unknown;
  /** When the answer was stored, in milliseconds since 1970. */
  at: number | undefined;
  tags: readonly string[];
  /** The names a drop of the client uses for the call, once the client has said them. */
  names?: readonly string[];
  /** Dropped, or old by its time when a component took it: it is asked for again. */
  old: boolean;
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

/** Whether that answer was dropped since, or was old already: a request for it runs or is about to. */
export function shownOld(key: string) {
  return shown.get(key)?.old === true;
}

/** Whether the client still has to say which drops are for the key. */
export function shownUnnamed(key: string) {
  const entry = shown.get(key);

  return entry !== undefined && entry.names === undefined;
}

/** The names a drop of the client uses for the call of the key (`api.where`). */
export function nameShown(key: string, names: readonly string[]) {
  const entry = shown.get(key);

  if (entry) {
    entry.names = names;
  }
}

/**
 * A drop of the client `owner` (`api.invalidate`, a write, a timer) that is no `touch`: what is kept of
 * the screen stays, as it did with `invalidateQueries`, and is old from now on.
 */
export function markOld(owner: string, dropped: readonly string[]) {
  for (const [key, entry] of shown) {
    // Without its names yet, an answer is taken for old: that costs one render of `isFetching`.
    if (
      key.startsWith(`${owner} `) &&
      (entry.names?.some(name => dropped.includes(name)) ?? true)
    ) {
      entry.old = true;
    }
  }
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
  old: boolean,
) {
  const before = shown.get(key);
  const entry: Shown = before ?? { data, at, tags, old, readers: 0 };

  clearTimeout(entry.timer);
  entry.timer = undefined;
  entry.data = data;
  entry.at = at;
  entry.old = old;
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
  touchedAt.set(tag, Date.now());

  for (const [key, entry] of shown) {
    if (entry.tags.includes(tag)) {
      // Also for a component that comes before the client has dropped the answer, or that has it still.
      if (typeof entry.data === 'object' && entry.data !== null) {
        gone.add(entry.data);
      }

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

/** When each key of `touch` was last used: an answer with the key that was stored before is void. */
const touchedAt = new Map<string, number>();

/** The answers a `touch` made void: the key of their query was another one after it. */
const gone = new WeakSet<object>();

/**
 * The address under which an answer was first seen: with `keepPrevious` a query gives the one of the
 * address before. Not the key: that has the token of a share, which a page gets while it shows answers.
 */
const origin = new WeakMap<object, string>();

/** `next` as the hooks give it: the object that is shown for the key already, when it says the same. */
export function sharedData<T>(key: string, next: T, address: string): T {
  if (typeof next !== 'object' || next === null) {
    return next;
  }

  if (!shared.has(next)) {
    const same = shareEqual(shownData(key), next);

    shared.set(next, same);
    origin.set(next, address);

    if (typeof same === 'object' && same !== null && !origin.has(same)) {
      origin.set(same, address);
    }
  }

  return shared.get(next) as T;
}

/**
 * `data` when it is an answer of the address that no `touch` made void, and nothing otherwise: the answer of
 * the address before is a placeholder, and one of before a `touch` is not shown again.
 */
export function ownData<T>(
  address: string,
  data: T,
  tags: readonly string[],
  storedAt: number | undefined,
): T | undefined {
  // By its time: the client may give the answer of before a `touch` as another object, read anew.
  if (storedAt !== undefined && tags.some(tag => storedAt < (touchedAt.get(tag) ?? 0))) {
    return undefined;
  }

  if (typeof data !== 'object' || data === null) {
    return data;
  }

  // By the object: an answer of the same moment as the `touch`, which the time does not tell apart.
  return gone.has(data) || (origin.get(data) ?? address) !== address ? undefined : data;
}

/** Whether an answer stored at `storedAt` is given without a request. Not in a hook: it reads the clock. */
export function isFresh(storedAt: number | undefined, staleTime: number) {
  return storedAt !== undefined && Date.now() - storedAt < staleTime;
}
