import { $state } from '@re-runes/react';

/** When each kind of data was last changed by the user: key -> `Date.now()`. */
export const modified = $state<Record<string, number>>({});

export function touch(key: string) {
  modified[key] = Date.now();
}
