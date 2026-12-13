import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { dashboardApi } from './dashboard.api';

// keepPreviousData: when the date range changes the old figures stay (dimmed) until the new ones land.
export const useDashboardSummary = (range) =>
  useQuery({
    queryKey: queryKeys.dashboard.summary({ from: range.from, to: range.to }),
    queryFn: () => dashboardApi.summary(range),
    placeholderData: keepPreviousData,
    staleTime: STALE.aggregate,
  });

// The activity feed refreshes itself in the background.
export const useActivity = (limit = 8) =>
  useQuery({
    queryKey: queryKeys.dashboard.activity(limit),
    queryFn: () => dashboardApi.activity(limit),
    refetchInterval: 30_000,
  });
