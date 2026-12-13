import { http } from '@/services/httpClient';

export const authApi = {
  login: (credentials) => http.post('/auth/login', credentials, { auth: false }).then((r) => r.data),
  logout: (refreshToken) => http.post('/auth/logout', { refreshToken }, { auth: false }),
  me: () => http.get('/auth/me').then((r) => r.data),
};
