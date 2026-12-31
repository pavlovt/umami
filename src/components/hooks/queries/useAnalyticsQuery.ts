import { type AnalyticsParameters, serializeAnalyticsQuery } from '@/lib/analytics-query';
import { useDateParameters } from '../useDateParameters';
import { useFilterParameters } from '../useFilterParameters';
import { type ResourceOptions, useResource } from '../useResource';
import { useTimezone } from '../useTimezone';

/** What a report asks with: the dates, the filters and the parameters of the page. */
export function useAnalyticsParameters(params: AnalyticsParameters & Record<string, any>) {
  const { startAt, endAt, timezone, unit } = useDateParameters();
  const { toUtc } = useTimezone();
  const filters = useFilterParameters({ includePagination: false });
  const { startDate, endDate, ...rest } = params;

  return serializeAnalyticsQuery({
    startAt,
    endAt,
    timezone,
    unit,
    ...filters,
    ...Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined)),
    // Dates arrive as profile-timezone wall-clock times, as useDateRange({ timezone }) returns them.
    ...(startDate != null && { startDate: toUtc(startDate) }),
    ...(endDate != null && { endDate: toUtc(endDate) }),
  });
}

export function useAnalyticsQuery<T>(
  path: string,
  params: AnalyticsParameters & Record<string, any>,
  options?: ResourceOptions,
) {
  const query = useAnalyticsParameters(params);

  return useResource<T>(`/websites/${params.websiteId}/${path}`, query, {
    enabled: !!params.websiteId,
    tags: [`websites:${path.split('/')[0]}`],
    ...options,
  });
}
