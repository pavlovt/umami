import { type ResourceOptions, useResource } from '../useResource';

type DateRange = {
  startDate?: string;
  endDate?: string;
};

export function useDateRangeQuery(websiteId: string, options?: ResourceOptions) {
  const { data } = useResource<DateRange>(`/websites/${websiteId}/daterange`, null, {
    enabled: !!websiteId,
    ...options,
  });

  return {
    startDate: data?.startDate ? new Date(data.startDate) : null,
    endDate: data?.endDate ? new Date(data.endDate) : null,
  };
}
