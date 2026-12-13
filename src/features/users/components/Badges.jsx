import { Badge } from '@/components/ui';
import { ROLE_OPTIONS, ROLE_TONES, STATUS_BY_VALUE } from '@/constants/users';

const ROLE_LABEL = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r.label]));

export const RoleBadge = ({ role }) => <Badge tone={ROLE_TONES[role] ?? 'neutral'}>{ROLE_LABEL[role] ?? role}</Badge>;

export function StatusBadge({ status }) {
  const s = STATUS_BY_VALUE[status];
  return <Badge tone={s?.tone ?? 'neutral'} dot>{s?.label ?? status}</Badge>;
}
