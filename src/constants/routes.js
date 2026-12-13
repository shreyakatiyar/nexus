export const ROUTES = {
  login: '/login',
  dashboard: '/',
  analytics: '/analytics',
  users: '/users',
  userDetail: (id = ':id') => `/users/${id}`,
  roles: '/roles',
  subscriptions: '/subscriptions',
  notifications: '/notifications',
  settings: '/settings',
  forbidden: '/403',
  designSystem: '/design-system',
};
