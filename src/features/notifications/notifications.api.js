import { http } from '@/services/httpClient';

export const notificationsApi = {
  list: (params, signal) => http.get('/notifications', params, { signal }), // { data, meta }
  unreadCount: () => http.get('/notifications/unread-count').then((r) => r.data.unread),
  setRead: (id, read) => http.patch(`/notifications/${id}`, { read }).then((r) => r.data),
  readAll: () => http.post('/notifications/read-all').then((r) => r.data),
  remove: (id) => http.delete(`/notifications/${id}`),
  clearRead: () => http.post('/notifications/clear-read').then((r) => r.data),
};
