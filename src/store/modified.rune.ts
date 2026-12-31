import { $state } from '@re-runes/react';
import { api } from '@/lib/api.rune';
import { forgetShown } from '@/lib/shown';

/** When each kind of data was last changed by the user: key -> `Date.now()`. */
export const modified = $state<Record<string, number>>({});

export function touch(key: string) {
  modified[key] = Date.now();
  // The key of a query was another one after this: a component that comes now shows nothing of before.
  forgetShown(key);
  // A data hook on torioki has the key as a tag of its call (`MIGRATION.md`, "U3: the pattern").
  void api.invalidate({ tags: [key] });
}
