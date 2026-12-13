// Mirrors store.Timezones on the server.
export const TIMEZONES = ['UTC', 'America/Los_Angeles', 'America/New_York', 'America/Sao_Paulo', 'Europe/London', 'Europe/Berlin', 'Africa/Lagos', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney'];

export const NOTIFICATION_OPTIONS = [
  { key: 'billing', label: 'Billing', description: 'Invoices, failed payments and plan changes.' },
  { key: 'security', label: 'Security', description: 'Sign-ins and password changes. Always on.', locked: true },
  { key: 'team', label: 'Team', description: 'New teammates and role changes.' },
  { key: 'product', label: 'Product updates', description: 'New features and tips.' },
  { key: 'weeklyDigest', label: 'Weekly digest', description: 'A Monday summary of your key metrics.' },
];
