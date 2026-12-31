import { $state } from '@re-runes/react';
import { api } from '@/lib/api.rune';

/** When each kind of data was last changed by the user: key -> `Date.now()`. */
export const modified = $state<Record<string, number>>({});

export function touch(key: string) {
  modified[key] = Date.now();
  // A data hook on torioki has the key as a tag of its call (`MIGRATION.md`, "U3: the pattern").
  void api.invalidate({ tags: [key] });
}
