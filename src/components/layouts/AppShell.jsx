import { Suspense, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { OnlineBanner } from './OnlineBanner';
import { RouteAnnouncer } from './RouteAnnouncer';
import { Skeleton } from '@/components/ui';

export function PageFallback() {
  return (
    <div className="space-y-6" aria-busy aria-label="Loading page">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function AppShell() {
  const mainRef = useRef(null);
  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to main content</a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <OnlineBanner />
        <Topbar />
        <main id="main" ref={mainRef} tabIndex={-1} className="pb-safe mx-auto w-full max-w-[1400px] flex-1 p-4 outline-none sm:p-6 lg:p-8">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <RouteAnnouncer mainRef={mainRef} />
    </div>
  );
}
