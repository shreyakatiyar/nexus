import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { analyticsApi } from './analytics.api';

const toParams = (range, granularity) => ({
  from: range.from, to: range.to, ...(granularity && granularity !== 'auto' ? { granularity } : {}),
});

function useAnalytics(key, fetcher, range, granularity) {
  const params = toParams(range, granularity);
  return useQuery({
    queryKey: queryKeys.analytics[key](params),
    queryFn: () => fetcher(params),
    placeholderData: keepPreviousData,
    staleTime: STALE.aggregate,
  });
}

export const useRevenue = (range, g) => useAnalytics('revenue', analyticsApi.revenue, range, g);
export const useUserGrowth = (range, g) => useAnalytics('userGrowth', analyticsApi.userGrowth, range, g);
export const useSubscriptionAnalytics = (range, g) => useAnalytics('subscriptions', analyticsApi.subscriptions, range, g);
