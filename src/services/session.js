// Token storage and refresh. Kept free of React/Redux so the HTTP client can use it.
// The access token lives only in memory. The refresh token is in localStorage for this
// mock; a production backend should deliver it as an httpOnly, SameSite cookie instead.
const REFRESH_KEY = 'nexus.refreshToken';

let accessToken = null;
let expiredHandler = () => {};
let refreshInFlight = null;

export const session = {
  getAccessToken: () => accessToken,
  getRefreshToken: () => localStorage.getItem(REFRESH_KEY),
  hasRefreshToken: () => !!localStorage.getItem(REFRESH_KEY),
  set({ accessToken: a, refreshToken: r }) {
    accessToken = a;
    if (r) localStorage.setItem(REFRESH_KEY, r);
  },
  clear() {
    accessToken = null;
    localStorage.removeItem(REFRESH_KEY);
  },
  /** Registered once by the app; called when a session can no longer be recovered. */
  onExpired(fn) { expiredHandler = fn; },
  notifyExpired() { expiredHandler(); },

  /**
   * Exchange the refresh token for a new session. Concurrent callers share one request:
   * refresh tokens rotate, so two parallel refreshes would invalidate each other.
   */
  refresh() {
    if (refreshInFlight) return refreshInFlight;
    const token = localStorage.getItem(REFRESH_KEY);
    if (!token) return Promise.resolve(null);

    refreshInFlight = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: token }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const { data } = await res.json();
        session.set(data);
        return data;
      })
      .catch(() => null)
      .finally(() => { refreshInFlight = null; });
    return refreshInFlight;
  },
};
