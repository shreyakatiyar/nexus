import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui';

// A lazy page whose file could not be downloaded (offline, or a new deploy removed the old chunk).
const isChunkError = (e) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(e?.message ?? '');

/** Shown when a route throws while loading or rendering. The rest of the app shell stays usable. */
export function RouteError() {
  const error = useRouteError();
  const chunk = isChunkError(error);
  const status = isRouteErrorResponse(error) ? error.status : null;
  if (!chunk) console.error('Route error', error);

  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger"><AlertTriangle className="size-6" aria-hidden /></div>
      <h1 className="text-lg font-semibold">{chunk ? 'This page could not be loaded' : status === 404 ? 'Page not found' : 'Something went wrong'}</h1>
      <p className="mt-1 text-sm text-muted">
        {chunk ? 'Check your connection, or the app may have been updated. Reload to get the latest version.' : 'An unexpected error occurred while showing this page. Your data is safe.'}
      </p>
      <Button className="mt-5" onClick={() => window.location.reload()}><RotateCw className="size-4" aria-hidden /> Reload page</Button>
    </div>
  );
}
