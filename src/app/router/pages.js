import { ROUTES } from '@/constants/routes';

// One loader per lazily-loaded page. The router uses them to render, and the sidebar calls
// them on hover/focus so the chunk is already downloaded by the time the link is clicked.
export const pageLoaders = {
  login: () => import('@/features/auth/pages/LoginPage'),
  dashboard: () => import('@/features/dashboard/DashboardPage'),
  analytics: () => import('@/features/analytics/AnalyticsPage'),
  users: () => import('@/features/users/UsersPage'),
  userDetail: () => import('@/features/users/UserDetailPage'),
  roles: () => import('@/features/roles/RolesPage'),
  subscriptions: () => import('@/features/subscriptions/SubscriptionsPage'),
  notifications: () => import('@/features/notifications/NotificationsPage'),
  settings: () => import('@/features/settings/SettingsPage'),
  forbidden: () => import('@/features/auth/pages/ForbiddenPage'),
  notFound: () => import('./NotFoundPage'),
};

const byPath = {
  [ROUTES.dashboard]: 'dashboard', [ROUTES.analytics]: 'analytics', [ROUTES.users]: 'users',
  [ROUTES.roles]: 'roles', [ROUTES.subscriptions]: 'subscriptions', [ROUTES.notifications]: 'notifications',
  [ROUTES.settings]: 'settings',
};

const warmed = new Set();
/** Start downloading a page's code. Safe to call repeatedly; failures are ignored (the real navigation retries). */
export function prefetchRoute(path) {
  const key = byPath[path];
  if (!key || warmed.has(key)) return;
  warmed.add(key);
  pageLoaders[key]().catch(() => warmed.delete(key));
}
