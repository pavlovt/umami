import { $state } from '@re-runes/react';
import type { DateRange } from '@/lib/types';

export interface WebsiteState {
  dateRange?: DateRange & { modified: number };
  dateCompare?: string;
}

export const websites = $state<Record<string, WebsiteState>>({});

export function setWebsiteDateRange(websiteId: string, dateRange: DateRange) {
  if (!websites[websiteId]) {
    websites[websiteId] = {};
  }

  websites[websiteId].dateRange = { ...dateRange, modified: Date.now() };
}

export function setWebsiteDateCompare(websiteId: string, dateCompare: string) {
  if (!websites[websiteId]) {
    websites[websiteId] = {};
  }

  websites[websiteId].dateCompare = dateCompare;
}
