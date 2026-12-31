import { afterEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@/test/render';
import { ExportButton } from './ExportButton';

afterEach(() => {
  vi.unstubAllGlobals();
});

// No page shows the button (every `allowDownload` is false), so it is checked here.
test('asks for the export of the website and downloads the zip', async () => {
  const fetchMock = vi.fn<(request: Request) => Promise<Response>>(async () =>
    Response.json({ zip: btoa('zip') }),
  );
  vi.stubGlobal('fetch', fetchMock);
  URL.createObjectURL = vi.fn(() => 'blob:zip');
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

  const { user } = render(<ExportButton websiteId="site-1" />);
  await user.click(screen.getByRole('button'));

  await waitFor(() => expect(click).toHaveBeenCalled());
  expect(fetchMock.mock.calls[0][0].url).toContain('/api/websites/site-1/export?');
  expect(fetchMock.mock.calls[0][0].url).toContain('format=json');
});
