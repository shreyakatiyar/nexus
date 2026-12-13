import { useEffect } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { Loader2 } from 'lucide-react';
import { session } from '@/services/session';
import { toast } from '@/lib/toast';
import { endSession, startSession } from '@/features/auth/useAuth';
import { authApi } from '@/features/auth/auth.api';
import { permissionsUpdated, selectAuthStatus } from '@/features/auth/auth.slice';
import { onForbidden, queryClient } from '@/services/queryClient';

const REFRESH_KEY = 'nexus.refreshToken';

/**
 * Restores a saved session before the app renders, so protected routes never flash
 * the login page on reload. Also reacts to session expiry and sign-out in other tabs.
 */
export function SessionGate({ children }) {
  const dispatch = useDispatch();
  const store = useStore();
  const status = useSelector(selectAuthStatus);

  useEffect(() => {
    session.onExpired(() => {
      endSession(dispatch);
      toast.info('Session expired', 'Please sign in again.');
    });

    // A 403 means this user's permissions may have changed (an admin edited their role).
    // Re-read them: the UI then hides what is no longer allowed and guards redirect.
    let syncing = false;
    onForbidden(async () => {
      if (syncing) return;
      syncing = true;
      try {
        const { permissions } = await authApi.me();
        const current = store.getState().auth.permissions;
        if (permissions.length !== current.length || permissions.some((p) => !current.includes(p))) {
          dispatch(permissionsUpdated(permissions));
          queryClient.invalidateQueries();
          toast.info('Your permissions changed', 'Your access was updated by an administrator.');
        }
      } catch { /* the next request will surface the real problem */ } finally { syncing = false; }
    });

    let active = true;
    (async () => {
      const data = session.hasRefreshToken() ? await session.refresh() : null;
      if (!active) return;
      if (data) startSession(dispatch, data);
      else endSession(dispatch);
    })();

    // Another tab signed out: its removal of the refresh token ends this session too.
    const onStorage = (e) => {
      if (e.key === REFRESH_KEY && e.newValue === null) endSession(dispatch);
    };
    window.addEventListener('storage', onStorage);
    return () => { active = false; window.removeEventListener('storage', onStorage); };
  }, [dispatch, store]);

  if (status === 'bootstrapping') {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
        <Loader2 className="size-6 animate-spin text-muted" />
      </div>
    );
  }
  return children;
}
