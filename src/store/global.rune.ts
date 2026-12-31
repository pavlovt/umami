import { $state } from '@re-runes/react';

/** Values that components far apart share by a key, such as `sidenav-collapsed`. Not kept. */
export const globalState = $state<Record<string, any>>({});

export function setGlobalState(key: string, value: any) {
  globalState[key] = value;
}
