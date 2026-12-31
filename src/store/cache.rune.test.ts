import { beforeEach, describe, expect, test } from 'vitest';
import { cache, setValue } from './cache.rune';

beforeEach(() => {
  for (const key of Object.keys(cache)) {
    delete cache[key];
  }
});

describe('setValue', () => {
  test('sets a value under the given key', () => {
    setValue('websites', 5);
    expect(cache.websites).toBe(5);
  });

  test('merges additional keys without dropping existing ones', () => {
    setValue('a', 1);
    setValue('b', 2);

    expect(cache.a).toBe(1);
    expect(cache.b).toBe(2);
  });

  test('overwrites an existing key', () => {
    setValue('a', 1);
    setValue('a', 2);
    expect(cache.a).toBe(2);
  });

  test('supports object values', () => {
    setValue('report', { id: 'r1' });
    expect(cache.report).toEqual({ id: 'r1' });
  });

  test('starts empty again once its keys are deleted', () => {
    setValue('a', 1);
    delete cache.a;

    expect(Object.keys(cache)).toEqual([]);
    expect(cache.a).toBeUndefined();
  });
});
