import { createBrowserRouter } from 'react-router-dom';
import { AppShell, PageFallback } from '@/components/layouts/AppShell';
import { GuestOnly, RequireAuth, RequirePermission } from '@/features/auth/components/RouteGuards';
import { PERMISSIONS as P } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { pageLoaders } from './pages';
import { RouteError } from './RouteError';

// Route-level code splitting: each page is its own chunk. `title` feeds the document title
// and the screen-reader announcement on navigation.
const page = (key, title) => ({ lazy: async () => ({ Component: (await pageLoaders[key]()).default }), handle: { title } });

// Route-level permission gate. The same permission is declared on the sidebar item,
// and the server enforces it again on the API.
const guarded = (permission, children) => ({
  element: <RequirePermission permission={permission} />,
  children,
});

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageFallback />,
    children: [{ path: ROUTES.login, ...page('login', 'Sign in') }],
  },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageFallback />,
    children: [
      {
        element: <AppShell />,
        errorElement: <RouteError />,
        children: [
          guarded(P.DASHBOARD_READ, [{ path: ROUTES.dashboard, ...page('dashboard', 'Dashboard') }]),
          guarded(P.ANALYTICS_READ, [{ path: ROUTES.analytics, ...page('analytics', 'Analytics') }]),
          guarded(P.USERS_READ, [
            { path: ROUTES.users, ...page('users', 'Users') },
            { path: ROUTES.userDetail(), ...page('userDetail', 'User') },
          ]),
          guarded(P.ROLES_READ, [{ path: ROUTES.roles, ...page('roles', 'Roles & Permissions') }]),
          guarded(P.SUBSCRIPTIONS_READ, [{ path: ROUTES.subscriptions, ...page('subscriptions', 'Subscriptions') }]),
          guarded(P.NOTIFICATIONS_READ, [{ path: ROUTES.notifications, ...page('notifications', 'Notifications') }]),
          { path: ROUTES.settings, ...page('settings', 'Settings') },
          { path: ROUTES.forbidden, ...page('forbidden', 'No access') },
          ...(import.meta.env.DEV
            ? [{ path: ROUTES.designSystem, lazy: async () => ({ Component: (await import('@/features/design-system/DesignSystemPage')).default }), handle: { title: 'Design system' } }]
            : []),
          { path: '*', ...page('notFound', 'Page not found') },
        ],
      },
    ],
  },
]);
