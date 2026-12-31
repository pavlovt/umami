import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { modified } from '@/store/modified.rune';
import { touch, useModified } from './useModified';

afterEach(() => {
  vi.useRealTimers();
  for (const key of Object.keys(modified)) {
    delete modified[key];
  }
});

test('a key that was never touched has no time', () => {
  const { result } = renderHook(() => useModified('websites'));

  expect(result.current.modified).toBeUndefined();
  expect(result.current.touch).toBe(touch);
});

test('touch gives the key the time of now, and its readers render again', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  let renders = 0;
  const { result } = renderHook(() => {
    renders++;
    return useModified('websites');
  });
  const before = renders;

  act(() => touch('websites'));

  expect(result.current.modified).toBe(new Date('2026-01-01T00:00:00.000Z').getTime());
  expect(renders).toBeGreaterThan(before);

  vi.setSystemTime(new Date('2026-01-01T00:00:05.000Z'));
  act(() => result.current.touch('websites'));

  expect(result.current.modified).toBe(new Date('2026-01-01T00:00:05.000Z').getTime());
});

// With zustand a reader followed its key alone. A read by a computed key follows the whole object
// (finding U-5 in MIGRATION-FINDINGS.md): this test says what the app had, and fails until it has it again.
test.fails('a reader of one key does not render for another key', () => {
  let renders = 0;
  renderHook(() => {
    renders++;
    return useModified('websites');
  });
  const before = renders;

  act(() => touch('teams'));

  expect(renders).toBe(before);
});

test('touch works outside a component', () => {
  touch('links');

  expect(modified.links).toEqual(expect.any(Number));
});
