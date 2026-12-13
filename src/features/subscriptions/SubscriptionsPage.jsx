import { useState } from 'react';
import { CreditCard, Receipt } from 'lucide-react';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, ErrorState, Meter, Skeleton } from '@/components/ui';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { prorate } from '@/lib/usage';
import { toast } from '@/lib/toast';
import { formatCurrency, formatDate, formatNumber } from '@/utils/format';
import { PlanCard } from './components/PlanCard';
import { useCancelSubscription, useChangePlan, useInvoices, useResumeSubscription, useSubscription } from './hooks';

const INVOICE_TONE = { paid: 'success', failed: 'danger' };
const DAY = 86_400_000;

function Loading() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading subscription">
      <Skeleton className="h-36" />
      <div className="grid gap-4 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>
      <Skeleton className="h-64" />
    </div>
  );
}

function Invoices() {
  const { data, isLoading, error, refetch } = useInvoices();
  return (
    <Card>
      <CardHeader title="Billing history" description="Invoices for this workspace." />
      <div className="border-t border-border">
        {isLoading ? <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9" />)}</div>
          : error ? <ErrorState error={error} onRetry={refetch} title="Could not load invoices" />
            : !data.length ? <EmptyState icon={Receipt} title="No invoices yet" description="Invoices appear here after your first billing date." />
              : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead>
                      <tr className="text-left text-xs font-medium tracking-wide text-muted uppercase">
                        <th scope="col" className="px-4 py-3 sm:px-5">Invoice</th>
                        <th scope="col" className="px-2 py-3">Date</th>
                        <th scope="col" className="hidden px-2 py-3 md:table-cell">Description</th>
                        <th scope="col" className="px-2 py-3 text-right">Amount</th>
                        <th scope="col" className="px-4 py-3 text-right sm:px-5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.map((inv) => (
                        <tr key={inv.id} className="border-t border-border">
                          <td className="px-4 py-3 font-mono text-xs sm:px-5">{inv.number}</td>
                          <td className="px-2 py-3 whitespace-nowrap">{formatDate(inv.date)}</td>
                          <td className="hidden px-2 py-3 text-muted md:table-cell">{inv.description}</td>
                          <td className="px-2 py-3 text-right tabular-nums">{formatCurrency(inv.amount)}</td>
                          <td className="px-4 py-3 text-right sm:px-5"><Badge tone={INVOICE_TONE[inv.status]} dot>{inv.status === 'paid' ? 'Paid' : 'Failed'}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
      </div>
    </Card>
  );
}

export default function SubscriptionsPage() {
  const { data: sub, isLoading, error, refetch } = useSubscription();
  const canManage = usePermission(P.SUBSCRIPTIONS_MANAGE);
  const change = useChangePlan();
  const cancel = useCancelSubscription();
  const resume = useResumeSubscription();
  const [choice, setChoice] = useState(null); // { plan, action }
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (isLoading) return <><PageHeader title="Subscriptions" /><Loading /></>;
  if (error) return <><PageHeader title="Subscriptions" /><Card><ErrorState error={error} onRetry={refetch} /></Card></>;

  const plans = sub.plans;
  const currentIdx = plans.findIndex((p) => p.id === sub.plan);
  const pendingName = plans.find((p) => p.id === sub.pendingPlan)?.name;
  const cancelling = sub.cancelAtPeriodEnd;
  const busy = change.isPending || cancel.isPending || resume.isPending;

  const periodDays = Math.round((new Date(sub.renewsAt) - new Date(sub.periodStart)) / DAY);

  const closeChoice = () => { setChoice(null); change.reset(); };
  const confirmChange = () => change.mutate(choice.plan.id, {
    onSuccess: (res) => {
      const { plan, action } = choice;
      closeChoice();
      toast.success(
        action === 'upgrade' ? `Upgraded to ${plan.name}` : action === 'keep' ? 'Downgrade cancelled' : `Downgrade to ${plan.name} scheduled`,
        action === 'upgrade' ? `${formatCurrency(res.invoice?.amount ?? 0)} was charged for the rest of this period.` : action === 'downgrade' ? `It takes effect on ${formatDate(sub.renewsAt)}.` : undefined,
      );
    },
  });

  // `at` is captured in the click handler so render stays pure; it only feeds the proration estimate.
  const onSelect = (plan, action) => { change.reset(); setChoice({ plan, action, at: Date.now() }); };
  const selectKeep = () => onSelect(plans[currentIdx], 'keep');

  const description = !choice ? null
    : choice.action === 'upgrade'
      ? `You will be charged ${formatCurrency(prorate(sub.planInfo.price, choice.plan.price, (new Date(sub.renewsAt) - choice.at) / DAY, periodDays))} today for the rest of this billing period, then ${formatCurrency(choice.plan.price)} per month.`
      : choice.action === 'downgrade'
        ? `${choice.plan.name} starts on ${formatDate(sub.renewsAt)}. You keep ${sub.planInfo.name} until then. Seats and storage must fit within ${choice.plan.name} limits.`
        : `You will stay on ${sub.planInfo.name} and the scheduled downgrade will be cancelled.`;

  return (
    <>
      <PageHeader title="Subscriptions" description="Your plan, usage and billing history." />

      {pendingName && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warning-soft p-4 text-sm text-warning">
          <span>Your plan changes to <b>{pendingName}</b> on {formatDate(sub.renewsAt)}.</span>
          {canManage && <Button variant="secondary" size="sm" onClick={selectKeep} disabled={busy}>Keep {sub.planInfo.name}</Button>}
        </div>
      )}

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={`${sub.planInfo.name} plan`}
            description={cancelling ? `Cancels on ${formatDate(sub.renewsAt)}. You keep access until then.` : `Renews on ${formatDate(sub.renewsAt)} for ${formatCurrency(sub.planInfo.price)}.`}
            action={<Badge tone={cancelling ? 'warning' : 'success'} dot>{cancelling ? 'Cancelling' : 'Active'}</Badge>}
          />
          <CardBody className="grid gap-5 pt-0 sm:grid-cols-3 sm:pt-0">
            <Meter label="Seats" used={sub.usage.seats} limit={sub.planInfo.seats} format={formatNumber} />
            <Meter label="API calls" used={sub.usage.apiCalls} limit={sub.planInfo.apiCalls} format={formatNumber} />
            <Meter label="Storage" used={sub.usage.storageGb} limit={sub.planInfo.storageGb} format={formatNumber} unit=" GB" />
          </CardBody>
          {canManage && (
            <div className="flex justify-end border-t border-border p-3 sm:px-5">
              {cancelling
                ? <Button variant="secondary" size="sm" loading={resume.isPending} disabled={busy} onClick={() => resume.mutate(undefined, { onSuccess: () => toast.success('Subscription resumed'), onError: (e) => toast.error('Could not resume', e.message) })}>Resume subscription</Button>
                : <Button variant="ghost" size="sm" className="text-danger" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel subscription</Button>}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title="Payment method" />
          <CardBody className="pt-0 sm:pt-0">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-surface-muted"><CreditCard className="size-5 text-muted" aria-hidden /></span>
              <div>
                <p className="text-sm font-medium">{sub.paymentMethod.brand} ending {sub.paymentMethod.last4}</p>
                <p className="text-xs text-muted">Expires {sub.paymentMethod.exp}</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-muted">Card changes are handled by the payment provider in a production setup.</p>
          </CardBody>
        </Card>
      </div>

      <h2 className="mb-3 text-base font-semibold">Plans</h2>
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        {plans.map((p, i) => (
          <PlanCard key={p.id} plan={p} current={sub.plan} pending={sub.pendingPlan} rank={i - currentIdx} canManage={canManage && !cancelling} busy={busy}
            onSelect={onSelect} />
        ))}
      </div>

      <Invoices />

      <ConfirmDialog
        open={!!choice} onClose={closeChoice} loading={change.isPending} tone="primary"
        title={choice?.action === 'upgrade' ? `Upgrade to ${choice.plan.name}?` : choice?.action === 'downgrade' ? `Downgrade to ${choice.plan.name}?` : 'Keep your current plan?'}
        confirmLabel={choice?.action === 'upgrade' ? 'Upgrade now' : choice?.action === 'downgrade' ? 'Schedule downgrade' : 'Keep plan'}
        onConfirm={confirmChange}
        description={(
          <span className="block space-y-3">
            <span className="block">{description}</span>
            {change.error && <span role="alert" className="block rounded-lg bg-danger-soft p-3 text-danger">{change.error.message}</span>}
          </span>
        )}
      />
      <ConfirmDialog
        open={confirmCancel} onClose={() => setConfirmCancel(false)} loading={cancel.isPending}
        title="Cancel subscription?" confirmLabel="Cancel at period end"
        description={`You keep full access until ${formatDate(sub.renewsAt)}. You can resume any time before then.`}
        onConfirm={() => cancel.mutate(undefined, {
          onSuccess: () => { setConfirmCancel(false); toast.success('Subscription will cancel', `Access continues until ${formatDate(sub.renewsAt)}.`); },
          onError: (e) => { setConfirmCancel(false); toast.error('Could not cancel', e.message); },
        })}
      />
    </>
  );
}
