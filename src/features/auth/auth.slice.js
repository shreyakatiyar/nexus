import { createSlice } from '@reduxjs/toolkit';

// status: 'bootstrapping' (restoring a saved session) | 'authenticated' | 'unauthenticated'
const authSlice = createSlice({
  name: 'auth',
  initialState: { status: 'bootstrapping', user: null, permissions: [] },
  reducers: {
    sessionStarted: (s, { payload }) => {
      s.status = 'authenticated';
      s.user = payload.user;
      s.permissions = payload.permissions;
    },
    sessionEnded: (s) => {
      s.status = 'unauthenticated';
      s.user = null;
      s.permissions = [];
    },
    permissionsUpdated: (s, { payload }) => { s.permissions = payload; },
    profileUpdated: (s, { payload }) => { s.user = { ...s.user, ...payload }; },
  },
});

export const { sessionStarted, sessionEnded, permissionsUpdated, profileUpdated } = authSlice.actions;
export const selectAuthStatus = (s) => s.auth.status;
export const selectUser = (s) => s.auth.user;
export const selectPermissions = (s) => s.auth.permissions;
export default authSlice.reducer;
