import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import { profileUpdated } from '@/features/auth/auth.slice';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { settingsApi } from './settings.api';

export const useProfile = () => useQuery({ queryKey: queryKeys.settings.profile, queryFn: settingsApi.profile, staleTime: STALE.static });
export const usePreferences = () => useQuery({ queryKey: queryKeys.settings.preferences, queryFn: settingsApi.preferences, staleTime: STALE.static });
export const useOrg = (enabled = true) => useQuery({ queryKey: queryKeys.settings.org, queryFn: settingsApi.org, staleTime: STALE.static, enabled });

// Forms show server field errors inline, so these skip the global error toast.
export function useUpdateProfile() {
  const qc = useQueryClient();
  const dispatch = useDispatch();
  return useMutation({
    meta: { silent: true },
    mutationFn: settingsApi.updateProfile,
    onSuccess: (profile) => {
      qc.setQueryData(queryKeys.settings.profile, profile);
      dispatch(profileUpdated({ name: profile.name })); // the top bar and menus read the name from the session
      qc.invalidateQueries({ queryKey: queryKeys.users.all }); // the user's name also appears in lists
    },
  });
}

export function useUpdateOrg() {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: settingsApi.updateOrg,
    onSuccess: (org) => qc.setQueryData(queryKeys.settings.org, org),
  });
}

export const useChangePassword = () => useMutation({ meta: { silent: true }, mutationFn: settingsApi.changePassword });

/** A switch flips instantly; if the server refuses, it flips back (and the caller says why). */
export function useUpdatePreferences() {
  const qc = useQueryClient();
  const key = queryKeys.settings.preferences;
  return useMutation({
    meta: { silent: true },
    mutationFn: settingsApi.updatePreferences,
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData(key);
      qc.setQueryData(key, next);
      return { previous };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}
