import { act } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useTeamQuery } from '@/components/hooks';
import { render, screen, waitFor } from '@/test/render';
import { TeamManage } from './TeamManage';

const calls: string[] = [];
const deleted = new Set<string>();

beforeEach(() => {
  calls.length = 0;
  deleted.clear();
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url);
    calls.push(`${request.method} ${pathname}`);

    if (request.method === 'DELETE') {
      deleted.add(pathname);
      return Response.json({ ok: true });
    }

    return deleted.has(pathname)
      ? Response.json({ error: { message: 'Not found', status: 404 } }, { status: 404 })
      : Response.json({ id: pathname.split('/').pop() });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// As `App`: it stays when the page is left, and reads the team of the address.
function Shell({ teamId }: { teamId?: string }) {
  const { data, error } = useTeamQuery(teamId);

  return (
    <>
      <p data-test="shell">{error ? 'error' : teamId ? (data?.id ?? '-') : 'left'}</p>
      {teamId && <TeamManage teamId={teamId} />}
    </>
  );
}

const shell = () => screen.getByTestId('shell').textContent;
const wait = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 50)));

// Expected to fail since re-runes 0.20.1, finding U-35 of MIGRATION-FINDINGS.md: a query of torioki that gets
// another address and is rendered again right after sends its request twice (4 requests here, not 3).
test.fails('a deleted team is not asked for again until its page is left, and is not kept after that', async () => {
  const { user, rerender } = render(<Shell teamId="gone" />);
  await waitFor(() => expect(shell()).toBe('gone'));

  await user.click(screen.getByRole('button', { name: 'Delete' }));
  await user.type(await screen.findByRole('textbox'), 'DELETE');
  await user.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1));
  await waitFor(() => expect(calls).toContain('DELETE /api/teams/gone'));
  await wait();

  // The page is still shown here: a 404 now would make `App` redirect to `/`.
  expect(calls).toEqual(['GET /api/teams/gone', 'DELETE /api/teams/gone']);
  expect(shell()).toBe('gone');

  rerender(<Shell />);
  await wait();
  expect(shell()).toBe('left');
  expect(calls).toHaveLength(2);

  // Back to the address: the kept answer is dropped, so the server is asked.
  rerender(<Shell teamId="gone" />);
  await waitFor(() => expect(shell()).toBe('error'));
  expect(calls).toHaveLength(3);
});
