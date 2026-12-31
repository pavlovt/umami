import { modified, touch } from '@/store/modified.rune';

export { touch };

export function useModified(key?: string) {
  return { modified: modified[key], touch };
}
