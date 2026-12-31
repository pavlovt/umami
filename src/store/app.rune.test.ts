import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  DATE_RANGE_CONFIG,
  DEFAULT_DATE_RANGE_VALUE,
  DEFAULT_LOCALE,
  DEFAULT_TIME_FORMAT,
  LOCALE_CONFIG,
  TIME_FORMAT_CONFIG,
  TIMEZONE_CONFIG,
} from '@/lib/constants';
import { getTimezone } from '@/lib/date';
import { getDateLocale } from '@/lib/lang';
import { setItem } from '@/lib/storage';
import {
  app,
  setDateRangeValue,
  setLocale,
  setShareData,
  setTimeFormat,
  setTimezone,
  setUser,
} from './app.rune';

const initialState = {
  locale: app.locale,
  timezone: app.timezone,
  timeFormat: app.timeFormat,
  dateRangeValue: app.dateRangeValue,
};

// Not the timezone of the machine, which is the default.
const otherTimezone = getTimezone() === 'Asia/Tokyo' ? 'America/New_York' : 'Asia/Tokyo';

beforeEach(() => {
  setLocale(initialState.locale);
  setTimezone(initialState.timezone);
  setTimeFormat(initialState.timeFormat);
  setDateRangeValue(initialState.dateRangeValue);
  setShareData(null, null);
  setUser(null);
  localStorage.clear();
});

describe('setTimezone', () => {
  test('updates the timezone', () => {
    setTimezone('America/New_York');
    expect(app.timezone).toBe('America/New_York');
  });

  test('leaves other fields untouched', () => {
    setTimezone('UTC');
    expect(app.locale).toBe(initialState.locale);
  });
});

describe('setLocale', () => {
  test('updates the locale', () => {
    setLocale('fr-FR');
    expect(app.locale).toBe('fr-FR');
  });
});

describe('setShareData', () => {
  test('sets both share and shareToken', () => {
    const share = { id: 'share-1' };
    const shareToken = { token: 'abc' };
    setShareData(share, shareToken);

    expect(app.share).toBe(share);
    expect(app.shareToken).toBe(shareToken);
  });

  test('clears share data with nulls', () => {
    setShareData({ id: 'share-1' }, { token: 'abc' });
    setShareData(null, null);

    expect(app.share).toBeNull();
    expect(app.shareToken).toBeNull();
  });
});

describe('setUser', () => {
  test('sets the user object', () => {
    const user = { id: 'user-1' };
    setUser(user);
    expect(app.user).toBe(user);
  });
});

describe('setDateRangeValue', () => {
  test('updates the date range value', () => {
    setDateRangeValue('7day');
    expect(app.dateRangeValue).toBe('7day');
  });
});

describe('setTimeFormat', () => {
  test('updates the time format and the clock of the date locales', () => {
    setTimeFormat('24h');

    expect(app.timeFormat).toBe('24h');
    expect(getDateLocale('en-US').formatLong.time({ width: 'short' })).toBe('HH:mm');

    setTimeFormat('12h');

    expect(getDateLocale('en-US').formatLong.time({ width: 'short' })).toBe('h:mm a');
  });
});

// The store of before read the browser's storage when it was loaded. What it found there has to
// be found now, and what is written has to be readable by the code that still reads the keys.
describe('settings kept in the browser', () => {
  async function load() {
    vi.resetModules();
    return import('./app.rune');
  }

  afterEach(() => {
    vi.resetModules();
  });

  test('with nothing stored the settings are the defaults, and nothing is written', async () => {
    const { app } = await load();

    expect(app.locale).toBe(DEFAULT_LOCALE);
    expect(app.timezone).toBe(getTimezone());
    expect(app.timeFormat).toBe(DEFAULT_TIME_FORMAT);
    expect(app.dateRangeValue).toBe(DEFAULT_DATE_RANGE_VALUE);
    expect(localStorage.length).toBe(0);
  });

  test('settings that the app of before saved are applied', async () => {
    // As `setItem` of `src/lib/storage` writes them: JSON.
    setItem(LOCALE_CONFIG, 'de-DE');
    setItem(TIMEZONE_CONFIG, otherTimezone);
    setItem(TIME_FORMAT_CONFIG, '24h');
    setItem(DATE_RANGE_CONFIG, '30day');

    const { app } = await load();

    expect(app.locale).toBe('de-DE');
    expect(app.timezone).toBe(otherTimezone);
    expect(app.timeFormat).toBe('24h');
    expect(app.dateRangeValue).toBe('30day');
  });

  test('a stored time format sets the clock of the date locales when the store loads', async () => {
    setItem(TIME_FORMAT_CONFIG, '24h');

    await load();
    const lang = await import('@/lib/lang');

    expect(lang.getDateLocale('en-US').formatLong.time({ width: 'short' })).toBe('HH:mm');
  });

  test('a stored value that cannot be read, or is empty, gives the default', async () => {
    localStorage.setItem(LOCALE_CONFIG, '{not json');
    localStorage.setItem(TIMEZONE_CONFIG, '""');
    localStorage.setItem(TIME_FORMAT_CONFIG, 'null');

    const { app } = await load();

    expect(app.locale).toBe(DEFAULT_LOCALE);
    expect(app.timezone).toBe(getTimezone());
    expect(app.timeFormat).toBe(DEFAULT_TIME_FORMAT);
  });

  // As before: `useLocale`, `useTimezone` and `TimeFormatSetting` write the key, not the store.
  test('a change is not written by the store', async () => {
    const { setLocale, setTimezone, setTimeFormat, setDateRangeValue } = await load();

    setLocale('fr-FR');
    setTimezone(otherTimezone);
    setTimeFormat('12h');
    setDateRangeValue('7day');
    await new Promise(resolve => setTimeout(resolve));

    expect(localStorage.length).toBe(0);
  });

  // The smoke flow "two tabs" pins it in the browser: a tab takes a setting on its next load.
  test('what another tab stores is not taken until the next load', async () => {
    const { app } = await load();

    localStorage.setItem(LOCALE_CONFIG, '"fr-FR"');
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: LOCALE_CONFIG,
        oldValue: null,
        newValue: '"fr-FR"',
        storageArea: localStorage,
      }),
    );
    await new Promise(resolve => setTimeout(resolve));

    expect(app.locale).toBe(DEFAULT_LOCALE);
    expect((await load()).app.locale).toBe('fr-FR');
  });
});
