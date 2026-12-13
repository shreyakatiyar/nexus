import { usePermission } from '@/hooks/usePermission';

/**
 * Renders children only when the user holds the permission. This is a UX convenience;
 * the server independently rejects unauthorized requests with 403.
 */
export function Can({ permission, fallback = null, children }) {
  return usePermission(permission) ? children : fallback;
}
