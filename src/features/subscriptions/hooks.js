import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { subscriptionApi } from './subscription.api';

export const useSubscription = () =>
  useQuery({ queryKey: queryKeys.subscription.current, queryFn: subscriptionApi.get, staleTime: STALE.standard });

export const useInvoices = () =>
  useQuery({ queryKey: queryKeys.subscription.invoices, queryFn: subscriptionApi.invoices, staleTime: STALE.aggregate });

// Billing changes are consequential and validated by the server (a downgrade can be refused),
// so they wait for the server instead of updating optimistically. Callers show the error
// inside their confirm dialog, hence `silent`. The server also files a notification, so the
// bell is refreshed too.
function useBillingMutation(fn) {
  const qc = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.subscription.all });
      qc.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export const useChangePlan = () => useBillingMutation(subscriptionApi.changePlan);
export const useCancelSubscription = () => useBillingMutation(subscriptionApi.cancel);
export const useResumeSubscription = () => useBillingMutation(subscriptionApi.resume);
