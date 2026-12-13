import {
  ArrowDownCircle, ArrowUpCircle, CircleDollarSign, CircleSlash, ShieldCheck, UserPlus, UserX, XCircle,
} from 'lucide-react';
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { cn } from '@/utils/cn';
import { formatRelative } from '@/utils/format';

// Wording lives here (presentation); the API only sends type, actor and target.
const EVENTS = {
  'user.created': { icon: UserPlus, tone: 'brand', text: (a, t) => <>{a} added a user to <b>{t}</b></> },
  'user.role_changed': { icon: ShieldCheck, tone: 'info', text: (a, t) => <>{a} changed a user's role at <b>{t}</b></> },
  'user.suspended': { icon: UserX, tone: 'warning', text: (a, t) => <>{a} suspended a user at <b>{t}</b></> },
  'invoice.paid': { icon: CircleDollarSign, tone: 'success', text: (_a, t) => <>Invoice paid by <b>{t}</b></> },
  'invoice.failed': { icon: XCircle, tone: 'danger', text: (_a, t) => <>Payment failed for <b>{t}</b></> },
  'subscription.upgraded': { icon: ArrowUpCircle, tone: 'success', text: (_a, t) => <><b>{t}</b> upgraded their plan</> },
  'subscription.downgraded': { icon: ArrowDownCircle, tone: 'warning', text: (_a, t) => <><b>{t}</b> downgraded their plan</> },
  'subscription.cancelled': { icon: CircleSlash, tone: 'danger', text: (_a, t) => <><b>{t}</b> cancelled their subscription</> },
};
const TONES = { brand: 'bg-brand-soft text-brand', info: 'bg-info-soft text-info', success: 'bg-success-soft text-success', warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger' };

export function ActivityFeed({ query, className }) {
  const { data, isLoading, error, refetch } = query;
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Recent activity" description="Updates every 30 seconds" />
      <div className="flex-1 px-4 pb-4 sm:px-5 sm:pb-5">
        {isLoading ? (
          <div className="space-y-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} className="py-8" />
        ) : !data?.length ? (
          <EmptyState title="No activity yet" description="Events will appear here as your team works." className="py-8" />
        ) : (
          <ol className="space-y-4">
            {data.map((e) => {
              const meta = EVENTS[e.type] ?? { icon: CircleDollarSign, tone: 'brand', text: () => e.type };
              const Icon = meta.icon;
              return (
                <li key={e.id} className="flex items-start gap-3">
                  <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', TONES[meta.tone])}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm break-words [&_b]:font-medium">{meta.text(e.actor, e.target)}</p>
                    <time dateTime={e.createdAt} className="text-xs text-muted">{formatRelative(e.createdAt)}</time>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Card>
  );
}
