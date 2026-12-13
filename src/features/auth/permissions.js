/** True when `granted` contains the permission (or every permission in an array). */
export function hasPermission(granted, required) {
  if (!required) return true;
  const list = Array.isArray(required) ? required : [required];
  return list.every((p) => granted.includes(p));
}
