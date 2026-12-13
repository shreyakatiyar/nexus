import { http } from '@/services/httpClient';

// params: { from, to, granularity? }  (granularity omitted => server picks from the span)
const get = (path) => (params) => http.get(path, params).then((r) => r.data);

export const analyticsApi = {
  revenue: get('/analytics/revenue'),
  userGrowth: get('/analytics/user-growth'),
  subscriptions: get('/analytics/subscriptions'),
};
