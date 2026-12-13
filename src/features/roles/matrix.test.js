import { diff, grant, groupPermissions, lockReason, revoke, toggle } from './matrix';

const catalog = [
  { id: 'users:read', group: 'Users' },
  { id: 'users:create', group: 'Users', requires: ['users:read'] },
  { id: 'users:delete', group: 'Users', requires: ['users:read'] },
  { id: 'roles:update', group: 'Access', adminOnly: true },
  { id: 'profile:update', group: 'Personal', baseline: true },
];

describe('role matrix rules', () => {
  it('granting an action also grants what it requires', () => {
    expect(grant(catalog, [], 'users:create').sort()).toEqual(['users:create', 'users:read']);
  });
  it('revoking a permission revokes everything that depends on it', () => {
    const all = ['users:read', 'users:create', 'users:delete', 'profile:update'];
    expect(revoke(catalog, all, 'users:read')).toEqual(['profile:update']);
    expect(revoke(catalog, all, 'users:create')).toEqual(['users:read', 'users:delete', 'profile:update']);
  });
  it('toggle flips in either direction', () => {
    expect(toggle(catalog, ['users:read'], 'users:delete')).toContain('users:delete');
    expect(toggle(catalog, ['users:read', 'users:delete'], 'users:delete')).toEqual(['users:read']);
  });
  it('explains why a cell is locked', () => {
    expect(lockReason(catalog[0], { locked: true })).toMatch(/admin/i);
    expect(lockReason(catalog[3], {})).toMatch(/admins/i);
    expect(lockReason(catalog[4], {})).toMatch(/keeps/i);
    expect(lockReason(catalog[0], {})).toBeNull();
  });
  it('diffs two sets', () => {
    expect(diff(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
  });
  it('groups the catalog in order', () => {
    expect(groupPermissions(catalog).map((g) => [g.name, g.items.length])).toEqual([['Users', 3], ['Access', 1], ['Personal', 1]]);
  });
});
