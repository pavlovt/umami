import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { globalState } from '@/store/global.rune';
import { useGlobalState } from './useGlobalState';

afterEach(() => {
  for (const key of Object.keys(globalState)) {
    delete globalState[key];
  }
});

test('the first value given for a key is its value, also for a reader that gives none', () => {
  const first = renderHook(() => useGlobalState('sidenav-collapsed', false));
  const second = renderHook(() => useGlobalState('sidenav-collapsed'));

  expect(first.result.current[0]).toBe(false);
  expect(second.result.current[0]).toBe(false);
  expect(globalState['sidenav-collapsed']).toBe(false);
});

test('a key with no first value is undefined', () => {
  const { result } = renderHook(() => useGlobalState('nothing'));

  expect(result.current[0]).toBeUndefined();
});

test('a value set by one reader reaches every reader of the key', () => {
  const first = renderHook(() => useGlobalState('sidenav-collapsed', false));
  const second = renderHook(() => useGlobalState('sidenav-collapsed', false));

  act(() => first.result.current[1](true));

  expect(first.result.current[0]).toBe(true);
  expect(second.result.current[0]).toBe(true);
});

test('a later first value does not replace the value of the key', () => {
  const first = renderHook(() => useGlobalState('sidenav-collapsed', false));
  act(() => first.result.current[1](true));

  const second = renderHook(() => useGlobalState('sidenav-collapsed', false));

  expect(second.result.current[0]).toBe(true);
});
