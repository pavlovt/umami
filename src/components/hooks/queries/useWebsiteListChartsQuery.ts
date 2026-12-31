import type { WebsiteListChartData } from '@/queries/sql/getWebsiteListCharts';
import { useResource } from '../useResource';
import { useTimezone } from '../useTimezone';

export interface WebsiteListChartsResponse {
  data: Record<string, WebsiteListChartData>;
}

function useListChartsQuery(path: string, idsInput: string[]) {
  const { timezone, canonicalizeTimezone } = useTimezone();
  const ids = Array.from(new Set(idsInput.map(id => id?.trim()).filter(Boolean))).sort();
  const resolvedTimezone = canonicalizeTimezone(timezone);

  return useResource<WebsiteListChartsResponse>(
    path,
    { ids: ids.join(','), timezone: resolvedTimezone },
    { enabled: ids.length > 0, staleTime: 5 * 60 * 1000 },
  );
}

export function useWebsiteListChartsQuery(websiteIds: string[]) {
  return useListChartsQuery('/websites/charts', websiteIds);
}

export function useLinkListChartsQuery(linkIds: string[]) {
  return useListChartsQuery('/links/charts', linkIds);
}

export function usePixelListChartsQuery(pixelIds: string[]) {
  return useListChartsQuery('/pixels/charts', pixelIds);
}
