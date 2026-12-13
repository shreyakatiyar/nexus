import { CreditCard, Mail, MailOpen, ShieldAlert, Sparkles, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatRelative } from '@/utils/format';
import { cn } from '@/utils/cn';

const CATEGORY = {
  billing: { icon: CreditCard, label: 'Billing', tone: 'bg-info-soft text-info' },
  security: { icon: ShieldAlert, label: 'Security', tone: 'bg-danger-soft text-danger' },
  team: { icon: Users, label: 'Team', tone: 'bg-brand-soft text-brand' },
  product: { icon: Sparkles, label: 'Product', tone: 'bg-warning-soft text-warning' },
};

/** One notification. `compact` drops the action buttons (used in the bell menu). */
export function NotificationItem({ item, onOpen, onToggleRead, onDelete, compact }) {
  const meta = CATEGORY[item.category] ?? CATEGORY.product;
  const Icon = meta.icon;
  return (
    <div className={cn('flex items-start gap-3 px-4 py-3', !item.read && 'bg-brand-soft/40')}>
      <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', meta.tone)}><Icon className="size-4" aria-hidden /></span>
      <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 text-left focus-visible:outline-2">
        <span className="flex items-center gap-2">
          <span className={cn('truncate text-sm', !item.read ? 'font-semibold' : 'font-medium')}>{item.title}</span>
          {!item.read && <><span className="size-2 shrink-0 rounded-full bg-brand" aria-hidden /><span className="sr-only">Unread</span></>}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{item.body}</span>
        <span className="mt-1 block text-xs text-muted">{meta.label} · {formatRelative(item.createdAt)}</span>
      </button>
      {!compact && (
        <div className="flex shrink-0 items-center">
          <Button variant="ghost" size="icon" aria-label={item.read ? `Mark "${item.title}" as unread` : `Mark "${item.title}" as read`} title={item.read ? 'Mark as unread' : 'Mark as read'} onClick={() => onToggleRead(item)}>
            {item.read ? <Mail className="size-4" /> : <MailOpen className="size-4" />}
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Delete "${item.title}"`} title="Delete" onClick={() => onDelete(item)}><Trash2 className="size-4" /></Button>
        </div>
      )}
    </div>
  );
}
