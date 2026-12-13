import { ApiError } from './ApiError';
import { session } from './session';

const BASE = '/api/v1';

function buildUrl(path, params) {
  const qs = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.append(k, v);
  });
  const query = qs.toString();
  return `${BASE}${path}${query ? `?${query}` : ''}`;
}

async function send(path, { method = 'GET', body, params, signal }) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = session.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(buildUrl(path, params), {
      method, headers, signal, body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError({ status: 0, code: 'NETWORK', message: 'Cannot reach the server. Check your connection.' });
  }

  if (res.status === 204) return null;
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const e = payload?.error;
    throw new ApiError({
      status: res.status, code: e?.code ?? 'UNKNOWN', fields: e?.fields ?? null,
      retryAfter: Number(res.headers.get('Retry-After')) || null,
      message: e?.message ?? `Request failed (${res.status})`,
    });
  }
  return payload;
}

/**
 * Perform a request, returning the response envelope. On an expired access token it
 * refreshes the session once and replays the request; if that fails the session ends.
 * Set `auth: false` for public endpoints (login) where a 401 is a normal answer.
 */
export async function request(path, opts = {}) {
  try {
    return await send(path, opts);
  } catch (err) {
    const recoverable = err instanceof ApiError && err.status === 401 && opts.auth !== false
      && ['TOKEN_EXPIRED', 'TOKEN_INVALID', 'UNAUTHENTICATED'].includes(err.code);
    if (!recoverable) throw err;

    const renewed = await session.refresh();
    if (!renewed) {
      session.notifyExpired();
      throw err;
    }
    return send(path, opts);
  }
}

export const http = {
  get: (path, params, opts) => request(path, { ...opts, params }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body: body ?? {} }),
  patch: (path, body, opts) => request(path, { ...opts, method: 'PATCH', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  delete: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
};
