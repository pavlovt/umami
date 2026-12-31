import type { Report } from '@/generated/prisma/client';
import { usePagedResource } from '../usePagedResource';
import { type ResourceOptions, useResource } from '../useResource';

function useDefinitionsQuery(
  feature: 'funnels' | 'goals',
  websiteId: string,
  options?: ResourceOptions,
) {
  return usePagedResource(`/websites/${websiteId}/${feature}`, null, {
    enabled: !!websiteId,
    tags: [`websites:${feature}`],
    ...options,
  });
}

function useDefinitionQuery(feature: 'funnels' | 'goals', websiteId: string, id: string) {
  return useResource<Omit<Report, 'parameters'> & { parameters: any }>(
    `/websites/${websiteId}/${feature}/${id}`,
    null,
    { enabled: !!websiteId && !!id, tags: [`websites:${feature}`] },
  );
}

export function useFunnelsQuery({ websiteId }: { websiteId: string }, options?: ResourceOptions) {
  return useDefinitionsQuery('funnels', websiteId, options);
}
export function useGoalsQuery({ websiteId }: { websiteId: string }, options?: ResourceOptions) {
  return useDefinitionsQuery('goals', websiteId, options);
}
export function useFunnelDefinitionQuery(websiteId: string, id: string) {
  return useDefinitionQuery('funnels', websiteId, id);
}
export function useGoalDefinitionQuery(websiteId: string, id: string) {
  return useDefinitionQuery('goals', websiteId, id);
}
