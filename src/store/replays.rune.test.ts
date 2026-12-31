import { afterEach, describe, expect, test } from 'vitest';
import { clearReplays, replayList, setReplays } from './replays.rune';

afterEach(() => {
  if (replayList.websiteId && replayList.source) {
    clearReplays(replayList.websiteId, replayList.source);
  }
});

describe('replay navigation store', () => {
  test('starts with no list', () => {
    expect(replayList).toMatchObject({ websiteId: undefined, source: undefined, replays: [] });
  });

  test('keeps the rows as they were given', () => {
    const rows = [{ id: 'replay-1' }];

    setReplays('website-1', 'replays', rows);

    expect(replayList.replays).toBe(rows);
    expect(replayList.replays[0]).toBe(rows[0]);
  });

  test('does not clear a newer replay list from another source', () => {
    setReplays('website-1', 'replays', [{ id: 'replay-1' }]);
    setReplays('website-1', 'saved', [{ visitId: 'replay-2' }]);

    clearReplays('website-1', 'replays');

    expect(replayList).toMatchObject({
      websiteId: 'website-1',
      source: 'saved',
      replays: [{ visitId: 'replay-2' }],
    });
  });

  test('clears the active list when its owner unmounts', () => {
    setReplays('website-1', 'replays', [{ id: 'replay-1' }]);

    clearReplays('website-1', 'replays');

    expect(replayList).toMatchObject({
      websiteId: undefined,
      source: undefined,
      replays: [],
    });
  });
});
