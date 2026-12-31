import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { BoardShareCreateForm } from '@/app/(main)/boards/[boardId]/BoardShareCreateForm';
import { ShareEditForm } from '@/app/(main)/websites/[websiteId]/settings/ShareEditForm';
import { modified } from '@/store/modified.rune';
import { go, open, reconnect, requests, server, settle, start, stop } from '@/test/caching-harness';
import { SimpleShareCreateForm } from './SimpleShareCreateForm';
import { SimpleShareEditForm } from './SimpleShareEditForm';

// Review D2 and D3 of the port: what the forms of a share did on master (an effect that loaded once,
// and `touch('shares')` after the `await` of the write).

beforeEach(start);
afterEach(stop);

const share = { id: 's', name: 'Before', slug: 'abc', parameters: {} };
const nameField = () => screen.getByDisplayValue(/Before|Typed/) as HTMLInputElement;

for (const [name, form] of [
  ['SimpleShareEditForm', <SimpleShareEditForm key="f" shareId="s" />],
  ['ShareEditForm', <ShareEditForm key="f" shareId="s" />],
] as const) {
  test(`D2 ${name}: what is typed stays when the connection is back, also while the share is asked again`, async () => {
    server.data = share;
    await open(form);
    fireEvent.change(nameField(), { target: { value: 'Typed' } });
    await go(5000);

    server.hold = true;
    await reconnect();
    expect(requests()).toHaveLength(2);
    expect(nameField().value).toBe('Typed');

    await act(async () => server.calls[1].answer());
    await settle();
    expect(nameField().value).toBe('Typed');
  });

  test(`D2 ${name}: opened again, it waits for the share as it is now`, async () => {
    server.data = share;
    const app = await open(form);
    await app.show(null);
    server.data = { ...share, name: 'Typed' };
    await app.show(form);

    expect(requests()).toHaveLength(2);
    expect(nameField().value).toBe('Typed');
  });
}

for (const [name, form, write] of [
  ['SimpleShareCreateForm', <SimpleShareCreateForm key="f" createPath="/links/l/shares" />, 'create'],
  ['BoardShareCreateForm', <BoardShareCreateForm key="f" boardId="b" />, 'create'],
  ['SimpleShareEditForm', <SimpleShareEditForm key="f" shareId="s" />, 'edit'],
  ['ShareEditForm', <ShareEditForm key="f" shareId="s" />, 'edit'],
] as const) {
  test(`D3 ${name}: the lists of shares hear of a write whose dialog was closed before the answer`, async () => {
    server.data = share;
    const app = await open(form);
    const before = modified.shares;
    await go(1000);

    if (write === 'create') {
      fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'New' } });
    }

    server.hold = true;
    await act(async () => {
      fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    });
    await settle();
    expect(requests('POST')).toHaveLength(1);

    await app.show(null);
    await act(async () => server.calls.find(call => call.method === 'POST')?.answer());
    await settle();

    expect(modified.shares).not.toBe(before);
    expect(modified.shares).toBeGreaterThan(0);
  });
}
