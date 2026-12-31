import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { dashboard, initialState, saveDashboard } from './dashboard.rune';

// A change is written to storage after the code that made it, not within it.
const written = () => new Promise(resolve => setTimeout(resolve));

beforeEach(async () => {
  dashboard.current = { ...initialState };
  await written();
  localStorage.clear();
});

describe('saveDashboard', () => {
  test('merges the provided settings into state', () => {
    saveDashboard({ editing: true });

    expect(dashboard.current.editing).toBe(true);
    expect(dashboard.current.showCharts).toBe(initialState.showCharts);
  });

  test('updates multiple fields at once', () => {
    saveDashboard({ limit: 20, isEdited: true, websiteOrder: ['a', 'b'] });

    expect(dashboard.current.limit).toBe(20);
    expect(dashboard.current.isEdited).toBe(true);
    expect(dashboard.current.websiteOrder).toEqual(['a', 'b']);
  });

  test('persists the resulting state to storage', async () => {
    saveDashboard({ editing: true });
    await written();

    const stored = JSON.parse(localStorage.getItem('umami.dashboard') as string);
    // The whole state, as before, not only what changed.
    expect(stored).toEqual({ ...initialState, editing: true });
  });
});

describe('settings kept in the browser', () => {
  afterEach(() => {
    vi.resetModules();
  });

  test('what the app of before stored is laid over the defaults', async () => {
    localStorage.setItem('umami.dashboard', JSON.stringify({ limit: 5, websiteOrder: ['b', 'a'] }));
    vi.resetModules();

    const { dashboard } = await import('./dashboard.rune');

    expect(dashboard.current).toEqual({ ...initialState, limit: 5, websiteOrder: ['b', 'a'] });
  });
});
