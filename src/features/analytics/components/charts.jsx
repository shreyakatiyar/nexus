import { ChartCard, ChartLegend, SegmentedBar, TrendChart } from '@/components/charts';
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { PLAN_SERIES, PRIMARY_COLOR } from '@/constants/charts';
import {
  formatAxisNumber, formatChartDate, formatCompactCurrency, formatCurrency, formatDelta, formatNumber, formatPercent, formatTickDate,
} from '@/utils/format';

// Series definitions are module constants so memoised charts receive stable props.
const TOTAL_REVENUE = [{ key: 'total', label: 'Revenue', color: PRIMARY_COLOR }];
const TOTAL_USERS = [{ key: 'totalUsers', label: 'Total users', color: PRIMARY_COLOR }];
const NEW_USERS = [{ key: 'newUsers', label: 'New users', color: PRIMARY_COLOR }];
const SUB_FLOW = [
  { key: 'newSubscriptions', label: 'New', color: 'var(--series-1)' },
  { key: 'cancelled', label: 'Cancelled', color: 'var(--danger)' },
];

const dateColumn = (granularity) => ({ key: 'date', label: 'Date', format: (v) => formatChartDate(v, granularity) });

const shared = { xFormatter: formatTickDate, labelFormatter: formatChartDate };

/** Headline figure + comparison, shown above a chart. */
function Summary({ value, change, label = 'vs previous period' }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-2xl font-semibold tracking-tight">{value}</span>
      {change != null && (
        <span className="text-xs text-muted">
          <span className={change >= 0 ? 'font-medium text-success' : 'font-medium text-danger'}>{change >= 0 ? '▲' : '▼'} {formatDelta(change)}</span> {label}
        </span>
      )}
    </p>
  );
}

const state = (q) => ({ isLoading: q.isLoading, isFetching: q.isFetching, error: q.error, onRetry: q.refetch, isEmpty: !q.isLoading && !q.error && !q.data?.points?.length });

export function RevenueTrendCard({ query, title = 'Revenue', description, className, height }) {
  const d = query.data;
  return (
    <ChartCard
      title={title} description={description} className={className} height={height} {...state(query)}
      summary={d && <Summary value={formatCurrency(d.summary.total)} change={d.summary.change} />}
      table={d && { caption: 'Revenue by period', rows: d.points, columns: [dateColumn(d.granularity), { key: 'total', label: 'Revenue', format: formatCurrency }] }}
    >
      {d && (
        <TrendChart
          data={d.points} series={TOTAL_REVENUE} variant="area" granularity={d.granularity} height={height}
          valueFormatter={formatCurrency} tickFormatter={formatCompactCurrency} {...shared}
        />
      )}
    </ChartCard>
  );
}

export function RevenueByPlanCard({ query }) {
  const d = query.data;
  return (
    <ChartCard
      title="Revenue by plan" description="Recognised revenue per subscription plan" {...state(query)}
      legend={<ChartLegend series={PLAN_SERIES} />}
      table={d && {
        caption: 'Revenue by plan', rows: d.points,
        columns: [dateColumn(d.granularity), ...PLAN_SERIES.map((s) => ({ key: s.key, label: s.label, format: formatCurrency }))],
      }}
    >
      {d && (
        <TrendChart
          data={d.points} series={PLAN_SERIES} variant="line" granularity={d.granularity}
          valueFormatter={formatCurrency} tickFormatter={formatCompactCurrency} {...shared}
        />
      )}
    </ChartCard>
  );
}

export function TotalUsersCard({ query }) {
  const d = query.data;
  return (
    <ChartCard
      title="Total users" description="Registered users at the end of each period" {...state(query)}
      summary={d && <Summary value={formatNumber(d.summary.totalUsers)} />}
      table={d && { caption: 'Total users', rows: d.points, columns: [dateColumn(d.granularity), { key: 'totalUsers', label: 'Total users', format: formatNumber }] }}
    >
      {d && (
        <TrendChart
          data={d.points} series={TOTAL_USERS} variant="area" zeroBased={false} flow={false} granularity={d.granularity}
          valueFormatter={formatNumber} tickFormatter={formatAxisNumber} {...shared}
        />
      )}
    </ChartCard>
  );
}

export function NewUsersCard({ query, height }) {
  const d = query.data;
  return (
    <ChartCard
      title="New users" description="Signups in each period" height={height} {...state(query)}
      summary={d && <Summary value={formatNumber(d.summary.newUsers)} change={d.summary.change} />}
      table={d && { caption: 'New users', rows: d.points, columns: [dateColumn(d.granularity), { key: 'newUsers', label: 'New users', format: formatNumber }] }}
    >
      {d && (
        <TrendChart
          data={d.points} series={NEW_USERS} variant="bar" granularity={d.granularity} height={height}
          valueFormatter={formatNumber} {...shared}
        />
      )}
    </ChartCard>
  );
}

export function SubscriptionFlowCard({ query, height = 360 }) {
  const d = query.data;
  return (
    <ChartCard
      title="Subscription changes" description="New subscriptions versus cancellations" height={height} {...state(query)}
      legend={<ChartLegend series={SUB_FLOW} shape="box" />}
      summary={d && <Summary value={`${d.summary.net >= 0 ? '+' : ''}${formatNumber(d.summary.net)} net`} />}
      table={d && {
        caption: 'Subscription changes', rows: d.points,
        columns: [dateColumn(d.granularity), { key: 'newSubscriptions', label: 'New', format: formatNumber }, { key: 'cancelled', label: 'Cancelled', format: formatNumber }, { key: 'active', label: 'Active', format: formatNumber }],
      }}
    >
      {d && <TrendChart data={d.points} series={SUB_FLOW} variant="bar" granularity={d.granularity} height={height} valueFormatter={formatNumber} {...shared} />}
    </ChartCard>
  );
}

const STATUS_LABELS = { active: 'Active', trialing: 'Trialing', past_due: 'Past due', cancelled: 'Cancelled in period' };

export function PlanMixCard({ query }) {
  const { data: d, isLoading, error, refetch, isFetching } = query;
  const parts = d?.byPlan.map((p, i) => ({ key: p.plan, label: PLAN_SERIES[i].label, value: p.count, color: PLAN_SERIES[i].color }));
  return (
    <Card>
      <CardHeader title="Active subscriptions by plan" description={d && `${formatNumber(d.summary.active)} active · ${formatCurrency(d.byPlan.reduce((s, p) => s + p.mrr, 0))} MRR`} />
      <div className={`px-4 pb-4 transition-opacity sm:px-5 sm:pb-5 ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
        {isLoading ? <Skeleton className="h-40" />
          : error ? <ErrorState error={error} onRetry={refetch} className="py-8" />
          : !parts?.some((p) => p.value) ? <EmptyState title="No active subscriptions" className="py-8" />
          : <SegmentedBar parts={parts} format={formatNumber} label="Active subscriptions by plan" />}
      </div>
    </Card>
  );
}

export function SubscriptionStatusCard({ query }) {
  const { data: d, isLoading, error, refetch, isFetching } = query;
  return (
    <Card>
      <CardHeader title="Subscription health" description="Status mix and churn for the selected period" />
      <div className={`px-4 pb-4 transition-opacity sm:px-5 sm:pb-5 ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
        {isLoading ? <Skeleton className="h-40" />
          : error ? <ErrorState error={error} onRetry={refetch} className="py-8" />
          : (
            <>
              <p className="flex items-baseline gap-2"><span className="text-2xl font-semibold tracking-tight">{formatPercent(d.summary.churnRate)}</span><span className="text-xs text-muted">churn in period</span></p>
              <ul className="mt-3 divide-y divide-border">
                {d.byStatus.map((s) => (
                  <li key={s.status} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-muted">{STATUS_LABELS[s.status]}</span>
                    <span className="font-semibold tabular-nums">{formatNumber(s.count)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
      </div>
    </Card>
  );
}
