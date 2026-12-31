import { $state } from '@re-runes/react';
import {
  DATE_RANGE_CONFIG,
  DEFAULT_DATE_RANGE_VALUE,
  DEFAULT_LOCALE,
  DEFAULT_THEME,
  DEFAULT_TIME_FORMAT,
  LOCALE_CONFIG,
  THEME_CONFIG,
  TIME_FORMAT_CONFIG,
  TIME_FORMATS,
  TIMEZONE_CONFIG,
} from '@/lib/constants';
import { getTimezone } from '@/lib/date';
import { setHour12 } from '@/lib/lang';
import { getItem } from '@/lib/storage';

const defaults = {
  locale: process.env.defaultLocale || DEFAULT_LOCALE,
  theme: DEFAULT_THEME,
  timezone: getTimezone(),
  timeFormat: DEFAULT_TIME_FORMAT,
  dateRangeValue: DEFAULT_DATE_RANGE_VALUE,
};

// The settings of the browser, read when the page loads, under the keys and in the form (JSON) that
// `src/lib/storage` writes. Who changes one writes it there (`useLocale`, `useTimezone`,
// `TimeFormatSetting`). Not `persisted`: it follows what another tab stores, and a tab of this app
// keeps its settings until it is loaded again (finding U-8).
const settings = $state({
  locale: (getItem(LOCALE_CONFIG) || defaults.locale) as string,
  // Nothing reads `theme`: the theme that is shown is react-zen's, under its own key `theme`.
  theme: (getItem(THEME_CONFIG) || defaults.theme) as string,
  timezone: (getItem(TIMEZONE_CONFIG) || defaults.timezone) as string,
  timeFormat: (getItem(TIME_FORMAT_CONFIG) || defaults.timeFormat) as string,
  dateRangeValue: (getItem(DATE_RANGE_CONFIG) || defaults.dateRangeValue) as string,
});

// Answers of the API, replaced as a whole: kept as they came, not made deeply reactive.
let share = $state.raw<any>(null);
let shareToken = $state.raw<{ token?: string } | null>(null);
let user = $state.raw<any>(null);

/** The state of the app. Read it where it is used, in a component or outside one. */
export const app = {
  get locale() {
    return settings.locale;
  },
  get theme() {
    return settings.theme;
  },
  get timezone() {
    return settings.timezone;
  },
  get timeFormat() {
    return settings.timeFormat;
  },
  get dateRangeValue() {
    return settings.dateRangeValue;
  },
  get share() {
    return share;
  },
  get shareToken() {
    return shareToken;
  },
  get user() {
    return user;
  },
};

function toHour12(timeFormat: string) {
  return timeFormat === TIME_FORMATS.h12
    ? true
    : timeFormat === TIME_FORMATS.h24
      ? false
      : undefined;
}

setHour12(toHour12(settings.timeFormat));

export function setTimezone(value: string) {
  settings.timezone = value;
}

export function setLocale(value: string) {
  settings.locale = value;
}

export function setTimeFormat(value: string) {
  setHour12(toHour12(value));
  settings.timeFormat = value;
}

export function setShareData(nextShare: object | null, nextShareToken: { token?: string } | null) {
  share = nextShare;
  shareToken = nextShareToken;
}

export function setUser(value: object) {
  user = value;
}

export function setDateRangeValue(value: string) {
  settings.dateRangeValue = value;
}
