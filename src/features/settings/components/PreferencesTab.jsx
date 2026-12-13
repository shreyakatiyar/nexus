import { useDispatch, useSelector } from 'react-redux';
import { Monitor, Moon, Sun } from 'lucide-react';
import { selectTheme, setTheme } from '@/app/store/ui.slice';
import { Card, CardHeader, ErrorState, Skeleton, Switch } from '@/components/ui';
import { toast } from '@/lib/toast';
import { cn } from '@/utils/cn';
import { NOTIFICATION_OPTIONS } from '../constants';
import { usePreferences, useUpdatePreferences } from '../hooks';

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

function Appearance() {
  const dispatch = useDispatch();
  const theme = useSelector(selectTheme);
  return (
    <Card>
      <CardHeader title="Appearance" description="Saved on this device." />
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3 border-t border-border p-4 sm:p-5">
        {THEMES.map(({ value, label, icon: Icon }) => (
          <button
            key={value} type="button" role="radio" aria-checked={theme === value} onClick={() => dispatch(setTheme(value))}
            className={cn('flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors', theme === value ? 'border-brand bg-brand-soft text-brand' : 'border-border hover:bg-surface-muted')}
          >
            <Icon className="size-5" aria-hidden />{label}
          </button>
        ))}
      </div>
    </Card>
  );
}

export function PreferencesTab() {
  const { data, isLoading, error, refetch } = usePreferences();
  const update = useUpdatePreferences();

  const toggle = (key, value) => {
    const next = { notifications: { ...data.notifications, [key]: value } };
    update.mutate(next, { onError: (e) => toast.error('Could not save preference', `${e.message} It was switched back.`) });
  };

  return (
    <div className="space-y-4">
      <Appearance />
      <Card>
        <CardHeader title="Notifications" description="Choose what lands in your inbox. Changes save automatically." />
        <div className="border-t border-border">
          {isLoading ? <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
            : error ? <ErrorState error={error} onRetry={refetch} title="Could not load preferences" />
              : (
                <ul className="divide-y divide-border">
                  {NOTIFICATION_OPTIONS.map((o) => (
                    <li key={o.key} className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{o.label}</p>
                        <p className="text-xs text-muted">{o.description}</p>
                      </div>
                      <Switch label={o.label} checked={!!data.notifications[o.key]} disabled={o.locked} onChange={(v) => toggle(o.key, v)} />
                    </li>
                  ))}
                </ul>
              )}
        </div>
      </Card>
    </div>
  );
}
