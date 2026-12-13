import { CreditCard, DollarSign, TrendingUp, Users } from 'lucide-react';
import { PageHeader } from '@/components/layouts/PageHeader';
import { DateRangeFilter, ErrorState, StatCard } from '@/components/ui';
import { useDateRange } from '@/hooks/useDateRange';
import { formatCompactCurrency, formatNumber, formatPercent } from '@/utils/format';
import { NewUsersCard, PlanMixCard, RevenueTrendCard } from '@/features/analytics/components/charts';
import { useRevenue, useSubscriptionAnalytics, useUserGrowth } from '@/features/analytics/hooks';
import { ActivityFeed } from './components/ActivityFeed';
import { useActivity, useDashboardSummary } from './hooks';

export default function DashboardPage() {
  const { range, setPreset, setCustom } = useDateRange('30d');
  const summary = useDashboardSummary(range);
  const revenue = useRevenue(range);
  const users = useUserGrowth(range);
  const subs = useSubscriptionAnalytics(range);
  const activity = useActivity(6);

  const k = summary.data?.kpis;
  const loading = summary.isLoading;
  const dim = summary.isFetching && !loading ? 'opacity-60 transition-opacity' : 'transition-opacity';

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="How the business is performing."
        actions={<DateRangeFilter range={range} onPreset={setPreset} onCustom={setCustom} />}
      />

      {summary.error && !k ? (
        <ErrorState error={summary.error} onRetry={summary.refetch} title="Could not load key metrics" />
      ) : (
        <section aria-label="Key metrics" className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${dim}`}>
          <StatCard loading={loading} label="Revenue" icon={DollarSign} value={k && formatCompactCurrency(k.revenue.value)} delta={k?.revenue.change} sparkline={k?.revenue.sparkline} />
          <StatCard loading={loading} label="Total users" icon={Users} value={k && formatNumber(k.users.value)} delta={k?.users.change} sparkline={k?.users.sparkline} />
          <StatCard loading={loading} label="Active subscriptions" icon={CreditCard} value={k && formatNumber(k.activeSubscriptions.value)} delta={k?.activeSubscriptions.change} sparkline={k?.activeSubscriptions.sparkline} />
          <StatCard loading={loading} label="Monthly growth" icon={TrendingUp} value={k && formatPercent(k.monthlyGrowth.value)} note="Revenue, last 30 days vs the 30 before" />
        </section>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <RevenueTrendCard query={revenue} title="Revenue" description="Recognised revenue over time" height={310} className="min-w-0 lg:col-span-2" />
        <ActivityFeed query={activity} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <NewUsersCard query={users} height={240} />
        <PlanMixCard query={subs} />
      </div>
    </>
  );
}
