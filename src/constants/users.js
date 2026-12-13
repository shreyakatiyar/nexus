export const DEPARTMENTS = ['Engineering', 'Sales', 'Marketing', 'Support', 'Finance', 'Operations', 'Design', 'People'];

export const USER_STATUSES = [
  { value: 'active', label: 'Active', tone: 'success' },
  { value: 'invited', label: 'Invited', tone: 'info' },
  { value: 'suspended', label: 'Suspended', tone: 'danger' },
];
export const STATUS_BY_VALUE = Object.fromEntries(USER_STATUSES.map((s) => [s.value, s]));

export const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin', description: 'Full access to everything, including roles and billing.' },
  { value: 'manager', label: 'Manager', description: 'Manages team members and sees business data. Cannot delete users or change roles.' },
  { value: 'viewer', label: 'Viewer', description: 'Read-only access to dashboards, analytics and the user directory.' },
];
export const ROLE_TONES = { admin: 'brand', manager: 'info', viewer: 'neutral' };

export const PAGE_SIZES = [10, 25, 50, 100];
