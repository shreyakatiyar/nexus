import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { queryClient } from '@/services/queryClient';
import { session } from '@/services/session';
import { authApi } from './auth.api';
import { selectAuthStatus, selectUser, sessionEnded, sessionStarted } from './auth.slice';

/** Establishes a session from a login/refresh response. */
export function startSession(dispatch, data) {
  session.set(data);
  dispatch(sessionStarted({ user: data.user, permissions: data.permissions }));
}

/** Clears local session state and all cached server data (it belongs to the old user). */
export function endSession(dispatch) {
  session.clear();
  queryClient.clear();
  dispatch(sessionEnded());
}

export function useAuth() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const status = useSelector(selectAuthStatus);

  const signOut = useCallback(async () => {
    const refreshToken = session.getRefreshToken();
    endSession(dispatch); // sign out locally first so the UI never waits on the network
    if (refreshToken) await authApi.logout(refreshToken).catch(() => {});
  }, [dispatch]);

  return { user, status, isAuthenticated: status === 'authenticated', signOut };
}
