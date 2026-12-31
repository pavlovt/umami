import { useEffect } from 'react';
import { globalState, setGlobalState } from '@/store/global.rune';

const useGlobalState = (key: string, value?: any) => {
  const stored = globalState[key];

  // The first value of a key was stored while rendering. Shared state cannot be written then, so
  // it is stored once the component is shown, and this render shows it already.
  useEffect(() => {
    if (value !== undefined && globalState[key] === undefined) {
      setGlobalState(key, value);
    }
  }, [key, value]);

  return [stored === undefined ? value : stored, (value: any) => setGlobalState(key, value)];
};

export { useGlobalState };
