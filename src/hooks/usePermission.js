import { useSelector } from 'react-redux';
import { selectPermissions } from '@/features/auth/auth.slice';
import { hasPermission } from '@/features/auth/permissions';

/** usePermission('users:create') -> boolean. Pass an array to require all of them. */
export function usePermission(required) {
  const granted = useSelector(selectPermissions);
  return hasPermission(granted, required);
}
