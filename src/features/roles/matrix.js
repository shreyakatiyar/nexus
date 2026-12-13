// Pure rules for editing a role's permissions. They mirror the server's validation
// (internal/auth/permissions.go) so the UI never offers a combination the API would reject;
// the server still checks everything.

/** Can this cell be toggled at all, and if not, why? */
export function lockReason(permission, role) {
  if (role.locked) return 'The admin role always has every permission.';
  if (permission.baseline) return 'Every role keeps this permission.';
  if (permission.adminOnly) return 'Only admins can hold this permission.';
  return null;
}

/** Granting a permission also grants what it requires. */
export function grant(catalog, current, id) {
  const next = new Set(current);
  const add = (pid) => {
    if (next.has(pid)) return;
    next.add(pid);
    catalog.find((p) => p.id === pid)?.requires?.forEach(add);
  };
  add(id);
  return [...next];
}

/** Revoking a permission also revokes everything that requires it. */
export function revoke(catalog, current, id) {
  const next = new Set(current);
  const drop = (pid) => {
    if (!next.delete(pid)) return;
    catalog.filter((p) => p.requires?.includes(pid)).forEach((p) => drop(p.id));
  };
  drop(id);
  return [...next];
}

export const toggle = (catalog, current, id) =>
  (current.includes(id) ? revoke(catalog, current, id) : grant(catalog, current, id));

/** Permissions gained and lost between two sets. */
export function diff(before, after) {
  const b = new Set(before);
  const a = new Set(after);
  return { added: after.filter((p) => !b.has(p)), removed: before.filter((p) => !a.has(p)) };
}

/** Group the catalog for display, keeping the server's order. */
export function groupPermissions(catalog) {
  const groups = [];
  catalog.forEach((p) => {
    let g = groups.find((x) => x.name === p.group);
    if (!g) groups.push((g = { name: p.group, items: [] }));
    g.items.push(p);
  });
  return groups;
}
