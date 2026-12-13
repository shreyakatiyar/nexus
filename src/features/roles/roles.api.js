import { http } from '@/services/httpClient';

export const rolesApi = {
  list: () => http.get('/roles').then((r) => r.data), // { roles, permissions }
  update: (role, permissions) => http.patch(`/roles/${role}`, { permissions }).then((r) => r.data),
};
