import { PageHeader } from '@/components/layouts/PageHeader';
import { DateRangeFilter, Select } from '@/components/ui';
import { useDateRange } from '@/hooks/useDateRange';
import {
  NewUsersCard, PlanMixCard, RevenueByPlanCard, RevenueTrendCard, SubscriptionFlowCard, SubscriptionStatusCard, TotalUsersCard,
} from './components/charts';
import { useRevenue, useSubscriptionAnalytics, useUserGrowth } from './hooks';

export default function AnalyticsPage() {
  const { range, granularity, setPreset, setCustom, setGranularity } = useDateRange('90d');
  const revenue = useRevenue(range, granularity);
  const users = useUserGrowth(range, granularity);
  const subs = useSubscriptionAnalytics(range, granularity);

  return (
    <>
      <PageHeader title="Analytics" description="Revenue, user growth and subscriptions. Every chart follows the filters below." />

      {/* One filter row scopes everything underneath it. */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <DateRangeFilter range={range} onPreset={setPreset} onCustom={setCustom} />
        <div className="w-36">
          <Select aria-label="Group by" value={granularity} onChange={(e) => setGranularity(e.target.value)}>
            <option value="auto">Auto interval</option>
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
          </Select>
        </div>
      </div>

      <div className="space-y-6">
        <section aria-labelledby="revenue-h" className="space-y-4">
          <h2 id="revenue-h" className="text-sm font-semibold tracking-wide text-muted uppercase">Revenue</h2>
          <div className="grid gap-4 xl:grid-cols-2">
            <RevenueTrendCard query={revenue} title="Total revenue" description="All plans combined" className="min-w-0" />
            <RevenueByPlanCard query={revenue} />
          </div>
        </section>

        <section aria-labelledby="users-h" className="space-y-4">
          <h2 id="users-h" className="text-sm font-semibold tracking-wide text-muted uppercase">User growth</h2>
          <div className="grid gap-4 xl:grid-cols-2">
            <TotalUsersCard query={users} />
            <NewUsersCard query={users} />
          </div>
        </section>

        <section aria-labelledby="subs-h" className="space-y-4">
          <h2 id="subs-h" className="text-sm font-semibold tracking-wide text-muted uppercase">Subscriptions</h2>
          <div className="grid gap-4 xl:grid-cols-2">
            <SubscriptionFlowCard query={subs} />
            <div className="grid gap-4">
              <PlanMixCard query={subs} />
              <SubscriptionStatusCard query={subs} />
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
