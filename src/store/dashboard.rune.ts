import { persisted } from '@re-runes/react/reactivity';
import { DASHBOARD_CONFIG, DEFAULT_WEBSITE_LIMIT } from '@/lib/constants';

export const initialState = {
  showCharts: true,
  limit: DEFAULT_WEBSITE_LIMIT,
  websiteOrder: [] as string[],
  websiteActive: [] as string[],
  editing: false,
  isEdited: false,
};

export type DashboardSettings = typeof initialState;

/**
 * The settings of the dashboard, at `dashboard.current`. They are kept in the browser under the key
 * and in the form of before; what is stored is laid over the defaults.
 */
export const dashboard = persisted<DashboardSettings>(
  DASHBOARD_CONFIG,
  { ...initialState },
  { deserialize: text => ({ ...initialState, ...JSON.parse(text) }) },
);

export function saveDashboard(settings: Partial<DashboardSettings>) {
  Object.assign(dashboard.current, settings);
}
