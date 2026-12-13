import { http } from '@/services/httpClient';

export const settingsApi = {
  profile: () => http.get('/me/profile').then((r) => r.data),
  updateProfile: (patch) => http.patch('/me/profile', patch).then((r) => r.data),
  preferences: () => http.get('/me/preferences').then((r) => r.data),
  updatePreferences: (prefs) => http.put('/me/preferences', prefs).then((r) => r.data),
  changePassword: (body) => http.post('/me/password', body),
  org: () => http.get('/org').then((r) => r.data),
  updateOrg: (patch) => http.patch('/org', patch).then((r) => r.data),
};
