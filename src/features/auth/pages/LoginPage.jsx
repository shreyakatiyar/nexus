import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Button, FormField, Input } from '@/components/ui';
import { ROUTES } from '@/constants/routes';
import { authApi } from '../auth.api';
import { loginSchema } from '../schemas';
import { startSession } from '../useAuth';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@nexus.dev', hint: 'Full access' },
  { role: 'Manager', email: 'manager@nexus.dev', hint: 'No deletes or roles' },
  { role: 'Viewer', email: 'viewer@nexus.dev', hint: 'Read-only' },
];
const DEMO_PASSWORD = 'Password123!';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const { register, handleSubmit, setValue, setError, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const login = useMutation({
    mutationFn: authApi.login,
    meta: { silent: true }, // errors are rendered inline below
    onSuccess: (data) => {
      startSession(dispatch, data);
      navigate(location.state?.from || ROUTES.dashboard, { replace: true });
    },
    onError: (err) => {
      // Map server-side field errors onto the form when present.
      Object.entries(err.fields ?? {}).forEach(([name, message]) => setError(name, { message }));
    },
  });

  const fillDemo = (email) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', DEMO_PASSWORD, { shouldValidate: true });
  };

  const formError = login.error && !login.error.fields ? login.error.message : null;

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand p-12 text-brand-fg lg:flex">
        <div className="flex items-center gap-2.5 text-lg font-semibold">
          <img src="/favicon.svg" alt="" className="size-8 rounded-lg bg-white/90 p-0.5" /> Nexus
        </div>
        <div>
          <h2 className="max-w-md text-3xl leading-tight font-semibold">One workspace to run your people, plans and performance.</h2>
          <p className="mt-4 max-w-md text-brand-fg/80">Manage teams, track revenue, and control access with role-based permissions enforced on every request.</p>
        </div>
        <p className="text-sm text-brand-fg/70">Nexus demo environment</p>
      </aside>

      <main className="pt-safe pb-safe flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 text-lg font-semibold lg:hidden">
            <img src="/favicon.svg" alt="" className="size-8" /> Nexus
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted">Welcome back. Enter your details to continue.</p>

          <form onSubmit={handleSubmit((v) => login.mutate(v))} noValidate className="mt-6 space-y-4">
            {formError && (
              <div role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
              </div>
            )}
            <FormField label="Email" error={errors.email?.message}>
              {(p) => <Input icon={Mail} type="email" autoComplete="username" inputMode="email" placeholder="you@company.com" {...p} {...register('email')} />}
            </FormField>
            <FormField label="Password" error={errors.password?.message}>
              {(p) => (
                <div className="relative">
                  <Input icon={Lock} type={showPassword ? 'text' : 'password'} autoComplete="current-password" className="pr-10" {...p} {...register('password')} />
                  <button
                    type="button" onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted hover:text-fg"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
            </FormField>
            <Button type="submit" className="w-full" size="lg" loading={login.isPending}>Sign in</Button>
          </form>

          <div className="mt-8 rounded-xl border border-border bg-surface-muted p-4">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">Demo accounts</p>
            <div className="mt-3 grid gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.email} type="button" onClick={() => fillDemo(a.email)}
                  className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 text-left text-sm transition-colors hover:border-brand"
                >
                  <span className="font-medium">{a.role}</span>
                  <span className="text-xs text-muted">{a.hint}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Click an account to fill the form. Password: <code className="rounded bg-surface px-1">{DEMO_PASSWORD}</code></p>
          </div>
        </div>
      </main>
    </div>
  );
}
