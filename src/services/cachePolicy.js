// How long each kind of data is considered fresh. Fresh data is served from cache with no
// request; stale data is shown immediately and refetched in the background.
export const STALE = {
  /** Reference data that changes only by explicit admin action (roles matrix, catalogs). */
  static: 5 * 60_000,
  /** Aggregates computed from history (analytics, dashboard KPIs). */
  aggregate: 2 * 60_000,
  /** Lists and records users edit (the default). */
  standard: 30_000,
  /** Prefetched on hover: just fresh enough to avoid a duplicate request on click. */
  prefetch: 15_000,
};
