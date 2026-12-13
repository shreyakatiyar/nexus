import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { toast } from '@/lib/toast';

const subscribe = (cb) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb); };
};

/**
 * Tells the user when the browser loses its connection. Reads of cached data keep working;
 * writes fail fast (and roll back) rather than queueing. On reconnect, stale data is refetched.
 */
export function OnlineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const qc = useQueryClient();
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) { wasOffline.current = true; return; }
    if (wasOffline.current) {
      wasOffline.current = false;
      toast.success('Back online', 'Refreshing your data.');
      qc.invalidateQueries();
    }
  }, [online, qc]);

  if (online) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-warning-soft px-4 py-2 text-sm font-medium text-warning">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      You are offline. You can browse loaded data, but changes will not be saved.
    </div>
  );
}
