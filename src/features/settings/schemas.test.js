import { orgSchema, passwordSchema, profileSchema } from './schemas';

const issues = (schema, v) => Object.fromEntries((schema.safeParse(v).error?.issues ?? []).map((i) => [i.path[0], i.message]));

describe('settings schemas', () => {
  it('profile: validates name, bio length and timezone', () => {
    const ok = { name: 'Ana Silva', title: '', bio: '', timezone: 'UTC' };
    expect(profileSchema.safeParse(ok).success).toBe(true);
    expect(issues(profileSchema, { ...ok, name: 'A' }).name).toMatch(/at least 2/);
    expect(issues(profileSchema, { ...ok, bio: 'x'.repeat(281) }).bio).toMatch(/280/);
    expect(profileSchema.safeParse({ ...ok, timezone: 'Mars/Base' }).success).toBe(false);
  });
  it('org: website is optional but must be a full URL', () => {
    const ok = { name: 'Acme', website: '', billingEmail: 'a@b.io', timezone: 'UTC', defaultRole: 'viewer' };
    expect(orgSchema.safeParse(ok).success).toBe(true);
    expect(orgSchema.safeParse({ ...ok, website: 'https://acme.io' }).success).toBe(true);
    expect(issues(orgSchema, { ...ok, website: 'acme.io' }).website).toMatch(/http/);
    expect(issues(orgSchema, { ...ok, billingEmail: 'nope' }).billingEmail).toMatch(/valid/);
    expect(orgSchema.safeParse({ ...ok, defaultRole: 'admin' }).success).toBe(false);
  });
  it('password: length, confirmation and reuse', () => {
    const ok = { currentPassword: 'oldpassword1', newPassword: 'brandnewpass1', confirmPassword: 'brandnewpass1' };
    expect(passwordSchema.safeParse(ok).success).toBe(true);
    expect(issues(passwordSchema, { ...ok, newPassword: 'short', confirmPassword: 'short' }).newPassword).toMatch(/10/);
    expect(issues(passwordSchema, { ...ok, confirmPassword: 'different12' }).confirmPassword).toMatch(/match/);
    expect(issues(passwordSchema, { ...ok, newPassword: 'oldpassword1', confirmPassword: 'oldpassword1' }).newPassword).toMatch(/not used/);
  });
});
