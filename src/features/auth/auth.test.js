import reducer, { sessionEnded, sessionStarted } from './auth.slice';
import { hasPermission } from './permissions';
import { loginSchema } from './schemas';

describe('hasPermission', () => {
  const granted = ['users:read', 'users:update'];
  it('allows when no permission is required', () => expect(hasPermission(granted, undefined)).toBe(true));
  it('checks a single permission', () => {
    expect(hasPermission(granted, 'users:read')).toBe(true);
    expect(hasPermission(granted, 'users:delete')).toBe(false);
  });
  it('requires every permission in an array', () => {
    expect(hasPermission(granted, ['users:read', 'users:update'])).toBe(true);
    expect(hasPermission(granted, ['users:read', 'users:delete'])).toBe(false);
  });
});

describe('auth slice', () => {
  it('starts bootstrapping, then authenticates and clears', () => {
    let state = reducer(undefined, { type: 'init' });
    expect(state.status).toBe('bootstrapping');
    state = reducer(state, sessionStarted({ user: { id: '1' }, permissions: ['users:read'] }));
    expect(state).toMatchObject({ status: 'authenticated', permissions: ['users:read'] });
    state = reducer(state, sessionEnded());
    expect(state).toEqual({ status: 'unauthenticated', user: null, permissions: [] });
  });
});

describe('loginSchema', () => {
  it('rejects bad input with readable messages', () => {
    const r = loginSchema.safeParse({ email: 'nope', password: '' });
    expect(r.success).toBe(false);
    const msgs = r.error.issues.map((i) => i.message);
    expect(msgs).toContain('Enter a valid email address');
    expect(msgs).toContain('Password is required');
  });
  it('accepts valid input', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
  });
});
