import { request } from './httpClient';
import { ApiError } from './ApiError';
import { session } from './session';

const json = (status, body, headers = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers });
const expired = () => json(401, { error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });

describe('http client', () => {
  let calls;
  beforeEach(() => {
    calls = [];
    session.clear();
    session.set({ accessToken: 'old', refreshToken: 'r1' });
    session.onExpired(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  const stub = (handler) => vi.stubGlobal('fetch', vi.fn(async (url, init) => { calls.push({ url, init }); return handler(url, init); }));

  it('sends the bearer token and unwraps the envelope', async () => {
    stub(() => json(200, { data: { ok: true } }));
    expect(await request('/x')).toEqual({ data: { ok: true } });
    expect(calls[0].init.headers.Authorization).toBe('Bearer old');
  });

  it('refreshes an expired token once and replays the request', async () => {
    stub((url) => {
      if (url.includes('/auth/refresh')) return json(200, { data: { accessToken: 'new', refreshToken: 'r2' } });
      return calls.filter((c) => c.url.includes('/x')).length === 1 ? expired() : json(200, { data: 'fresh' });
    });
    expect(await request('/x')).toEqual({ data: 'fresh' });
    expect(calls.map((c) => c.url.split('/api/v1')[1])).toEqual(['/x', '/auth/refresh', '/x']);
    expect(calls[2].init.headers.Authorization).toBe('Bearer new');
  });

  it('shares one refresh between concurrent requests (refresh tokens rotate)', async () => {
    stub(async (url, init) => {
      if (url.includes('/auth/refresh')) { await new Promise((r) => setTimeout(r, 20)); return json(200, { data: { accessToken: 'new', refreshToken: 'r2' } }); }
      return init.headers.Authorization === 'Bearer new' ? json(200, { data: url }) : expired();
    });
    await Promise.all([request('/a'), request('/b'), request('/c')]);
    expect(calls.filter((c) => c.url.includes('/auth/refresh'))).toHaveLength(1);
  });

  it('ends the session when the refresh fails', async () => {
    const expiredHandler = vi.fn();
    session.onExpired(expiredHandler);
    stub((url) => (url.includes('/auth/refresh') ? json(401, { error: { code: 'REFRESH_INVALID' } }) : expired()));
    await expect(request('/x')).rejects.toBeInstanceOf(ApiError);
    expect(expiredHandler).toHaveBeenCalledOnce();
  });

  it('does not try to refresh public endpoints', async () => {
    stub(() => json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password.' } }));
    await expect(request('/auth/login', { method: 'POST', body: {}, auth: false })).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
    expect(calls).toHaveLength(1);
  });

  it('turns validation errors, Retry-After and network failures into ApiError', async () => {
    stub(() => json(422, { error: { code: 'VALIDATION_ERROR', message: 'Fix it', fields: { email: 'Taken' } } }));
    await expect(request('/x')).rejects.toMatchObject({ status: 422, fields: { email: 'Taken' }, isRetryable: false });
    stub(() => json(429, { error: { code: 'RATE_LIMITED', message: 'Slow down' } }, { 'Retry-After': '3' }));
    await expect(request('/x')).rejects.toMatchObject({ status: 429, retryAfter: 3, isRetryable: true });
    stub(() => { throw new TypeError('Failed to fetch'); });
    await expect(request('/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK', isRetryable: true });
  });

  it('returns null for 204 and builds query strings without empty values', async () => {
    stub(() => json(204, null));
    expect(await request('/x', { params: { a: 1, b: '', c: undefined, d: 'x y' } })).toBeNull();
    expect(calls[0].url).toBe('/api/v1/x?a=1&d=x+y');
  });
});
