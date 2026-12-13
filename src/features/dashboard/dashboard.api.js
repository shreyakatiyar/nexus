import { http } from '@/services/httpClient';

export const dashboardApi = {
  summary: ({ from, to }) => http.get('/dashboard/summary', { from, to }).then((r) => r.data),
  activity: (limit) => http.get('/dashboard/activity', { limit }).then((r) => r.data),
};
