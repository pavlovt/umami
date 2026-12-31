import { $state } from '@re-runes/react';

export const cache = $state<Record<string, any>>({});

export function setValue(key: string, value: any) {
  cache[key] = value;
}
