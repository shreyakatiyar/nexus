import {
  LayoutDashboard, BarChart3, Users, ShieldCheck, CreditCard, Bell, Settings, Palette,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS as P } from '@/constants/permissions';

// Items the user lacks `permission` for are filtered out of the sidebar.
export const NAV_ITEMS = [
  { label: 'Dashboard', permission: P.DASHBOARD_READ, to: ROUTES.dashboard, icon: LayoutDashboard, end: true },
  { label: 'Analytics', permission: P.ANALYTICS_READ, to: ROUTES.analytics, icon: BarChart3 },
  { label: 'Users', permission: P.USERS_READ, to: ROUTES.users, icon: Users },
  { label: 'Roles & Permissions', permission: P.ROLES_READ, short: 'Roles', to: ROUTES.roles, icon: ShieldCheck },
  { label: 'Subscriptions', permission: P.SUBSCRIPTIONS_READ, to: ROUTES.subscriptions, icon: CreditCard },
  { label: 'Notifications', permission: P.NOTIFICATIONS_READ, to: ROUTES.notifications, icon: Bell },
  { label: 'Settings', to: ROUTES.settings, icon: Settings },
];

export const DEV_NAV_ITEMS = [
  { label: 'Design system', to: ROUTES.designSystem, icon: Palette },
];
