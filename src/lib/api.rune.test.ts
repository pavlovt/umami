import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ApiError } from '@/lib/api.rune';
import { AUTH_TOKEN, SHARE_CONTEXT_HEADER, SHARE_TOKEN_HEADER } from '@/lib/constants';

let setShareData: (share: object | null, shareToken: { token?: string } | null) => void;
const fetchMock = vi.fn<(input: Request, init?: RequestInit) => Promise<Response>>();

// A new client for each test, with the store that it reads.
async function load() {
  vi.resetModules();
  setShareData = (await import('@/store/app.rune')).setShareData;
  return (await import('./api.rune')).api;
}

function sent(index = 0) {
  const [request, init] = fetchMock.mock.calls[index];
  return { request, init };
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json({ ok: true }));
  vi.stubGlobal('fetch', fetchMock);
  localStorage.setItem(AUTH_TOKEN, JSON.stringify('first-token'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('a call goes to the API with the headers of src/lib/fetch and the token of the user', async () => {
  const api = await load();

  await api.get('/websites', { query: { page: 2 } });

  const { request, init } = sent();
  expect(request.url).toBe(`${window.location.origin}/api/websites?page=2`);
  expect(request.headers.get('accept')).toBe('application/json');
  expect(request.headers.get('content-type')).toBe('application/json');
  expect(request.headers.get('authorization')).toBe('Bearer first-token');
  expect(request.headers.has(SHARE_TOKEN_HEADER)).toBe(false);
  expect(init?.cache).toBe('no-cache');
});

test('the token is read for each request', async () => {
  const api = await load();

  await api.get('/me');
  localStorage.setItem(AUTH_TOKEN, JSON.stringify('second-token'));
  await api.get('/me');

  expect(sent(1).request.headers.get('authorization')).toBe('Bearer second-token');
});

test('the headers of a share are sent while a share is set, and not after', async () => {
  const api = await load();

  setShareData({ shareId: 'share-1' }, { token: 'share-token' });
  await api.get('/websites/1/stats');
  setShareData(null, null);
  await api.get('/websites/1/stats');

  expect(sent(0).request.headers.get(SHARE_TOKEN_HEADER)).toBe('share-token');
  expect(sent(0).request.headers.get(SHARE_CONTEXT_HEADER)).toBe('1');
  expect(sent(1).request.headers.has(SHARE_TOKEN_HEADER)).toBe(false);
  expect(sent(1).request.headers.has(SHARE_CONTEXT_HEADER)).toBe(false);
});

test('a write sends its body as JSON', async () => {
  const api = await load();

  await api.post('/websites', { name: 'Site' });

  const { request } = sent();
  expect(request.method).toBe('POST');
  expect(await request.json()).toEqual({ name: 'Site' });
});

test('a refused call rejects with the message, the code and the status of the answer', async () => {
  const api = await load();
  fetchMock.mockImplementation(async () =>
    Response.json(
      { error: { message: 'Unauthorized', code: 'unauthorized', status: 401 } },
      { status: 401 },
    ),
  );

  const error = (await api.get('/me').catch(reason => reason)) as ApiError;

  expect(error).toBeInstanceOf(Error);
  expect(error.constructor).toBe(Error);
  expect(error.message).toBe('Unauthorized');
  expect(error.code).toBe('unauthorized');
  expect(error.status).toBe(401);
});

test('a failure of the network rejects with what fetch threw', async () => {
  const api = await load();
  const failure = new TypeError('Failed to fetch');
  fetchMock.mockImplementation(async () => {
    throw failure;
  });

  await expect(api.get('/me')).rejects.toBe(failure);
});

test('an answer that is not JSON rejects with a SyntaxError, as res.json() did', async () => {
  const api = await load();
  fetchMock.mockImplementation(
    async () =>
      new Response('<h1>Error</h1>', { status: 500, headers: { 'content-type': 'text/html' } }),
  );

  await expect(api.get('/me')).rejects.toBeInstanceOf(SyntaxError);
});

test('with API_URL the routes of the app itself stay with the app', async () => {
  vi.stubEnv('apiUrl', 'https://api.example.com/v1');
  const api = await load();

  await api.get('/websites');
  await api.post('/auth/login', { username: 'admin' });

  expect(sent(0).request.url).toBe('https://api.example.com/v1/websites');
  const { request } = sent(1);
  expect(request.url).toBe(`${window.location.origin}/api/auth/login`);
  expect(request.method).toBe('POST');
  expect(request.headers.get('authorization')).toBe('Bearer first-token');
  expect(await request.json()).toEqual({ username: 'admin' });
});
