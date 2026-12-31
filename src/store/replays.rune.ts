import { $state } from '@re-runes/react';

export type ReplaySource = 'replays' | 'saved';

let websiteId = $state<string | undefined>(undefined);
let source = $state<ReplaySource | undefined>(undefined);
// Rows of the API, replaced as a whole: kept as they came.
let replays = $state.raw<any[]>([]);

/** The list that the open replay is stepped through: the rows of the table the user came from. */
export const replayList = {
  get websiteId() {
    return websiteId;
  },
  get source() {
    return source;
  },
  get replays() {
    return replays;
  },
};

export function setReplays(nextWebsiteId: string, nextSource: ReplaySource, nextReplays: any[]) {
  websiteId = nextWebsiteId;
  source = nextSource;
  replays = nextReplays;
}

export function clearReplays(ofWebsiteId: string, ofSource: ReplaySource) {
  if (websiteId === ofWebsiteId && source === ofSource) {
    websiteId = undefined;
    source = undefined;
    replays = [];
  }
}
