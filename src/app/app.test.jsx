import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, createMemoryRouter, RouterProvider } from 'react-router-dom';
import authReducer, { sessionStarted } from '@/features/auth/auth.slice';
import { RequirePermission } from '@/features/auth/components/RouteGuards';
import { Can } from '@/features/auth/components/Can';
import { OnlineBanner } from '@/components/layouts/OnlineBanner';
import { RouteError } from '@/app/router/RouteError';
import { ErrorBoundary } from '@/app/providers/ErrorBoundary';
import { toastStore } from '@/lib/toast';

function storeWith(permissions) {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch(sessionStarted({ user: { id: 'u1', name: 'Test', role: 'viewer' }, permissions }));
  return store;
}
const wrap = (store, ui) => (
  <Provider store={store}><QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider></Provider>
);

describe('permission gating', () => {
  it('Can renders children only with the permission', () => {
    const { rerender } = render(wrap(storeWith(['users:read']), <Can permission="users:delete"><button>Delete</button></Can>));
    expect(screen.queryByText('Delete')).not.toBeInTheDocument();
    rerender(wrap(storeWith(['users:delete']), <Can permission="users:delete"><button>Delete</button></Can>));
    expect(screen.getByText('Delete')).toBeInTheDocument();
  });

  const routes = (store) => wrap(store, (
    <MemoryRouter initialEntries={['/secret']}>
      <Routes>
        <Route element={<RequirePermission permission="roles:read" />}><Route path="/secret" element={<p>Secret page</p>} /></Route>
        <Route path="/403" element={<p>No access</p>} />
      </Routes>
    </MemoryRouter>
  ));
  it('RequirePermission sends users without it to /403', () => {
    render(routes(storeWith(['users:read'])));
    expect(screen.getByText('No access')).toBeInTheDocument();
  });
  it('RequirePermission lets permitted users through', () => {
    render(routes(storeWith(['roles:read'])));
    expect(screen.getByText('Secret page')).toBeInTheDocument();
  });
});

describe('OnlineBanner', () => {
  const setOnline = (v) => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: v }); window.dispatchEvent(new Event(v ? 'online' : 'offline')); };
  afterEach(() => setOnline(true));

  it('appears when the connection drops and announces recovery', () => {
    render(wrap(storeWith([]), <OnlineBanner />));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    act(() => setOnline(false));
    expect(screen.getByRole('status')).toHaveTextContent(/offline/i);
    act(() => setOnline(true));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(toastStore.getSnapshot().some((t) => t.title === 'Back online')).toBe(true);
  });
});

describe('error handling UI', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it('ErrorBoundary contains a crashing child and can recover', () => {
    let crash = true;
    const Bomb = () => { if (crash) throw new Error('kaboom'); return <p>Recovered</p>; };
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    crash = false;
    act(() => screen.getByRole('button', { name: /try again/i }).click());
    expect(screen.getByText('Recovered')).toBeInTheDocument();
  });

  const renderRouteError = (err) => {
    const router = createMemoryRouter([{ path: '/', loader: () => { throw err; }, element: <p>never</p>, errorElement: <RouteError /> }]);
    render(<RouterProvider router={router} />);
  };
  it('RouteError explains a failed chunk download and offers a reload', async () => {
    renderRouteError(new TypeError('Failed to fetch dynamically imported module: /assets/x.js'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i);
    expect(screen.getByRole('button', { name: /reload/i })).toBeInTheDocument();
  });
  it('RouteError shows a generic message for other failures', async () => {
    renderRouteError(new Error('boom'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i);
  });
});
