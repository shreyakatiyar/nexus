import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bug, Check } from 'lucide-react';
import { Button, Dropdown, DropdownItem } from '@/components/ui';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { http } from '@/services/httpClient';
import { cn } from '@/utils/cn';

// Development-only control for the API's failure injection (server/internal/middleware/chaos.go).
// It lets you watch retries, optimistic rollback and error states happen on demand.
const PRESETS = [
  { label: 'Off', cfg: { failureRate: 0, extraLatencyMs: 0, scope: 'writes', status: 503 } },
  { label: 'Writes fail 50% (503)', cfg: { failureRate: 0.5, extraLatencyMs: 0, scope: 'writes', status: 503 } },
  { label: 'All writes fail (500)', cfg: { failureRate: 1, extraLatencyMs: 0, scope: 'writes', status: 500 } },
  { label: 'All requests fail (503)', cfg: { failureRate: 1, extraLatencyMs: 0, scope: 'all', status: 503 } },
  { label: 'Rate limited (429)', cfg: { failureRate: 1, extraLatencyMs: 0, scope: 'writes', status: 429 } },
  { label: 'Slow network (+2s)', cfg: { failureRate: 0, extraLatencyMs: 2000, scope: 'all', status: 503 } },
];

const KEY = ['dev', 'chaos'];
const same = (a, b) => a && Object.keys(b).every((k) => a[k] === b[k]);

export function ChaosMenu() {
  const allowed = usePermission(P.ROLES_UPDATE);
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: KEY, queryFn: () => http.get('/dev/chaos').then((r) => r.data),
    enabled: import.meta.env.DEV && allowed, staleTime: Infinity, retry: false,
  });
  const set = useMutation({
    meta: { silent: true },
    mutationFn: (cfg) => http.put('/dev/chaos', cfg).then((r) => r.data),
    onSuccess: (cfg) => qc.setQueryData(KEY, cfg),
  });

  if (!import.meta.env.DEV || !allowed) return null;
  const active = data && (data.failureRate > 0 || data.extraLatencyMs > 0);

  return (
    <Dropdown
      trigger={(p) => (
        <Button variant="ghost" size="icon" aria-label="Failure injection (dev)" data-testid="chaos-trigger" className={cn(active && 'bg-warning-soft text-warning')} {...p}>
          <Bug className="size-[18px]" />
        </Button>
      )}
    >
      {() => (
        <>
          <div className="border-b border-border px-3 py-2">
            <p className="text-sm font-medium">Failure injection</p>
            <p className="text-xs text-muted">Dev only. Makes the API misbehave.</p>
          </div>
          {PRESETS.map((p) => (
            <DropdownItem key={p.label} onClick={() => set.mutate(p.cfg)} disabled={set.isPending}>
              <span className="flex-1">{p.label}</span>
              {same(data, p.cfg) && <Check className="size-4 text-brand" aria-label="Active" />}
            </DropdownItem>
          ))}
        </>
      )}
    </Dropdown>
  );
}
