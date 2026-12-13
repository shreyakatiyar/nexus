import { Check } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import { PLAN_SERIES } from '@/constants/charts';
import { formatCurrency, formatNumber } from '@/utils/format';
import { cn } from '@/utils/cn';

const limit = (n, unit = '') => (n ? `${formatNumber(n)}${unit}` : 'Unlimited');

export function PlanCard({ plan, current, pending, rank, canManage, busy, onSelect }) {
  const series = PLAN_SERIES.find((s) => s.key === plan.id);
  const isCurrent = current === plan.id;
  const action = isCurrent ? (pending ? 'keep' : null) : rank > 0 ? 'upgrade' : 'downgrade';
  return (
    <Card className={cn('flex flex-col p-5', isCurrent && 'ring-2 ring-brand')} aria-current={isCurrent || undefined}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <span className="size-2.5 rounded-full" style={{ background: series?.color }} aria-hidden />{plan.name}
        </h3>
        {isCurrent && <Badge tone="brand">Current plan</Badge>}
        {pending === plan.id && <Badge tone="warning">Scheduled</Badge>}
      </div>
      <p className="mt-3"><span className="text-3xl font-semibold tabular-nums">{formatCurrency(plan.price)}</span><span className="text-sm text-muted"> / month</span></p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
        {[['Seats', limit(plan.seats)], ['API calls', limit(plan.apiCalls)], ['Storage', limit(plan.storageGb, ' GB')]].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-surface-muted px-1 py-2"><dt className="text-muted">{k}</dt><dd className="mt-0.5 font-medium tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <ul className="mt-4 flex-1 space-y-2 text-sm">
        {plan.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{f}</li>)}
      </ul>
      {canManage && action && (
        <Button className="mt-5" variant={action === 'upgrade' ? 'primary' : 'secondary'} disabled={busy} onClick={() => onSelect(plan, action)}>
          {action === 'upgrade' ? `Upgrade to ${plan.name}` : action === 'downgrade' ? `Downgrade to ${plan.name}` : `Keep ${plan.name}`}
        </Button>
      )}
    </Card>
  );
}
