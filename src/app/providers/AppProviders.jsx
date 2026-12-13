import { Provider as ReduxProvider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { store } from '@/app/store/store';
import { queryClient } from '@/services/queryClient';
import { Toaster } from '@/components/ui';
import { SessionGate } from './SessionGate';
import { ThemeSync } from './ThemeSync';
import { ErrorBoundary } from './ErrorBoundary';

export function AppProviders({ children }) {
  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeSync />
        <ErrorBoundary><SessionGate>{children}</SessionGate></ErrorBoundary>
        <Toaster />
      </QueryClientProvider>
    </ReduxProvider>
  );
}
