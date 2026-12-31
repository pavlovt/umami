import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getItem } from '@/lib/storage';
import { checkVersion, version } from './version.rune';

vi.mock('@/lib/storage', () => ({
  getItem: vi.fn(),
}));

const initialState = {
  current: '1.0.0',
  latest: null,
  hasUpdate: false,
  checked: false,
  releaseUrl: null,
};

function mockFetch(response: { ok: boolean; body?: any }) {
  return vi.fn().mockResolvedValue({
    ok: response.ok,
    json: async () => response.body,
  });
}

beforeEach(() => {
  Object.assign(version, initialState);
  vi.mocked(getItem).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('checkVersion', () => {
  test('does not update state when the request fails', async () => {
    vi.stubGlobal('fetch', mockFetch({ ok: false }));

    await checkVersion();

    expect(version.checked).toBe(false);
    expect(version.latest).toBeNull();
  });

  test('marks an update available when latest is newer', async () => {
    vi.mocked(getItem).mockReturnValue(null);
    vi.stubGlobal(
      'fetch',
      mockFetch({ ok: true, body: { latest: '2.0.0', url: 'https://release' } }),
    );

    await checkVersion();

    expect(version.checked).toBe(true);
    expect(version.latest).toBe('2.0.0');
    expect(version.hasUpdate).toBe(true);
    expect(version.releaseUrl).toBe('https://release');
  });

  test('does not flag an update when latest is not newer', async () => {
    vi.mocked(getItem).mockReturnValue(null);
    vi.stubGlobal('fetch', mockFetch({ ok: true, body: { latest: '0.9.0', url: 'x' } }));

    await checkVersion();

    expect(version.checked).toBe(true);
    expect(version.hasUpdate).toBe(false);
  });

  test('does not flag an update when the latest version was already dismissed', async () => {
    vi.mocked(getItem).mockReturnValue({ version: '2.0.0' });
    vi.stubGlobal('fetch', mockFetch({ ok: true, body: { latest: '2.0.0', url: 'x' } }));

    await checkVersion();

    expect(version.checked).toBe(true);
    expect(version.hasUpdate).toBe(false);
  });
});
