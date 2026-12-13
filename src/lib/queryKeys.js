// One place for query keys so invalidation never depends on remembering a string.
export const queryKeys = {
  dashboard: {
    summary: (range) => ['dashboard', 'summary', range],
    activity: (limit) => ['dashboard', 'activity', limit],
  },
  analytics: {
    revenue: (params) => ['analytics', 'revenue', params],
    userGrowth: (params) => ['analytics', 'user-growth', params],
    subscriptions: (params) => ['analytics', 'subscriptions', params],
  },
  roles: { all: ['roles'] },
  subscription: { all: ['subscription'], current: ['subscription', 'current'], invoices: ['subscription', 'invoices'] },
  notifications: {
    all: ['notifications'],
    lists: () => ['notifications', 'list'],
    list: (params) => ['notifications', 'list', params],
    unread: ['notifications', 'unread'],
  },
  settings: { profile: ['settings', 'profile'], preferences: ['settings', 'preferences'], org: ['settings', 'org'] },
  users: {
    all: ['users'],
    lists: () => ['users', 'list'],
    list: (params) => ['users', 'list', params],
    detail: (id) => ['users', 'detail', id],
  },
};
