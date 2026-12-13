// Mirrors server/internal/auth/permissions.go. The server enforces these;
// the client uses them to guard routes and shape the UI.
export const PERMISSIONS = {
  DASHBOARD_READ: 'dashboard:read',
  ANALYTICS_READ: 'analytics:read',
  USERS_READ: 'users:read',
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_DELETE: 'users:delete',
  USERS_ASSIGN_ROLE: 'users:assign-role',
  ROLES_READ: 'roles:read',
  ROLES_UPDATE: 'roles:update',
  SUBSCRIPTIONS_READ: 'subscriptions:read',
  SUBSCRIPTIONS_MANAGE: 'subscriptions:manage',
  ORG_READ: 'org:read',
  ORG_UPDATE: 'org:update',
  NOTIFICATIONS_READ: 'notifications:read',
  PROFILE_UPDATE: 'profile:update',
};
