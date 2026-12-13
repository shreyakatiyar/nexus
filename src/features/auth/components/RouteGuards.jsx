import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ROUTES } from '@/constants/routes';
import { usePermission } from '@/hooks/usePermission';
import { selectAuthStatus } from '../auth.slice';

/** Redirects anonymous visitors to the login page, remembering where they were headed. */
export function RequireAuth() {
  const status = useSelector(selectAuthStatus);
  const location = useLocation();
  if (status !== 'authenticated') {
    return <Navigate to={ROUTES.login} replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}

/** Keeps signed-in users off the login page. */
export function GuestOnly() {
  const status = useSelector(selectAuthStatus);
  const location = useLocation();
  if (status === 'authenticated') {
    return <Navigate to={location.state?.from || ROUTES.dashboard} replace />;
  }
  return <Outlet />;
}

/** Blocks a route unless the user holds the permission; shows the 403 page instead. */
export function RequirePermission({ permission }) {
  const allowed = usePermission(permission);
  return allowed ? <Outlet /> : <Navigate to={ROUTES.forbidden} replace />;
}
