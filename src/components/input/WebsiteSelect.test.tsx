import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { render, waitFor } from '@/test/render';
import { WebsiteSelect } from './WebsiteSelect';

// The list is asked for through the client of the API (`useUserWebsitesQuery` is on torioki), so the
// request is read where it leaves: at `fetch`.
const fetchMock = vi.fn(async (_request: Request) => Response.json({ data: [] }));

vi.mock('@/components/hooks/useNavigation', () => ({ useNavigation: () => ({ query: {} }) }));
vi.mock('@/components/hooks', async () => {
  const { useUserWebsitesQuery } = await import('@/components/hooks/queries/useUserWebsitesQuery');

  return {
    useLoginQuery: () => ({ user: { id: 'user-1' } }),
    useMessages: () => ({
      t: (value: string) => value,
      labels: { selectWebsite: 'Select website' },
      messages: { noResultsFound: 'No results found' },
    }),
    useWebsiteQuery: () => ({ data: undefined }),
    useUserWebsitesQuery,
  };
});

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function requestedPath() {
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());

  return fetchMock.mock.lastCall[0].url.replace(`${window.location.origin}/api`, '');
}

test('requests team websites when includeTeams is true', async () => {
  render(<WebsiteSelect includeTeams onChange={vi.fn()} />);

  expect(await requestedPath()).toBe(
    '/users/user-1/websites?search=&pageSize=100&includeTeams=true',
  );
});

test('omits includeTeams from the request when it is false', async () => {
  render(<WebsiteSelect includeTeams={false} onChange={vi.fn()} />);

  expect(await requestedPath()).toBe('/users/user-1/websites?search=&pageSize=100');
});

test('requests only the selected team websites inside a team', async () => {
  render(<WebsiteSelect teamId="team-1" includeTeams={false} onChange={vi.fn()} />);

  expect(await requestedPath()).toBe('/teams/team-1/websites?search=&pageSize=100');
});
