import { ApiError } from './ApiError';
import { retryDelay, shouldRetry } from './queryClient';

const err = (status, extra) => new ApiError({ status, ...extra });

describe('retry policy', () => {
  it('retries transient failures only', () => {
    [0, 500, 503, 429].forEach((s) => expect(shouldRetry(0, err(s))).toBe(true));
    [400, 401, 403, 404, 422].forEach((s) => expect(shouldRetry(0, err(s))).toBe(false));
  });
  it('gives up after two retries', () => {
    expect(shouldRetry(1, err(500))).toBe(true);
    expect(shouldRetry(2, err(500))).toBe(false);
  });
  it('does not retry unknown errors', () => expect(shouldRetry(0, new Error('boom'))).toBe(false));
  it('backs off exponentially with jitter, within bounds', () => {
    for (let i = 0; i < 50; i++) {
      const d0 = retryDelay(0, err(500));
      const d2 = retryDelay(2, err(500));
      expect(d0).toBeGreaterThanOrEqual(500); expect(d0).toBeLessThanOrEqual(1000);
      expect(d2).toBeGreaterThanOrEqual(2000); expect(d2).toBeLessThanOrEqual(4000);
    }
  });
  it('honours Retry-After, capped at 10s', () => {
    expect(retryDelay(0, err(429, { retryAfter: 3 }))).toBe(3000);
    expect(retryDelay(0, err(429, { retryAfter: 99 }))).toBe(10000);
  });
});
