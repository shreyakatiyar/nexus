import { http } from '@/services/httpClient';

export const usersApi = {
  // Returns { data, meta } so the table gets both rows and the server's total.
  list: (params, signal) => http.get('/users', params, { signal }),
  get: (id) => http.get(`/users/${id}`).then((r) => r.data),
  create: (body) => http.post('/users', body).then((r) => r.data),
  update: (id, patch) => http.patch(`/users/${id}`, patch).then((r) => r.data),
  remove: (id) => http.delete(`/users/${id}`),
  bulk: (payload) => http.post('/users/bulk', payload).then((r) => r.data),
};
