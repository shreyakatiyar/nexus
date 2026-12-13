import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Tabs } from '@/components/ui';
import { PERMISSIONS as P } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { OrganizationTab } from './components/OrganizationTab';
import { PreferencesTab } from './components/PreferencesTab';
import { ProfileTab } from './components/ProfileTab';
import { SecurityTab } from './components/SecurityTab';

export default function SettingsPage() {
  const [sp, setSp] = useSearchParams();
  const canSeeOrg = usePermission(P.ORG_READ);
  const tabs = [
    { value: 'profile', label: 'Profile' },
    { value: 'preferences', label: 'Preferences' },
    ...(canSeeOrg ? [{ value: 'organization', label: 'Organization' }] : []),
    { value: 'security', label: 'Security' },
  ];
  const requested = sp.get('tab');
  const tab = tabs.some((t) => t.value === requested) ? requested : 'profile'; // unknown or forbidden tabs fall back
  const Panel = { profile: ProfileTab, preferences: PreferencesTab, organization: OrganizationTab, security: SecurityTab }[tab];

  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, preferences and workspace." />
      <Tabs tabs={tabs} value={tab} onChange={(v) => setSp(v === 'profile' ? {} : { tab: v }, { replace: true })} className="mb-4" />
      <div role="tabpanel" className="max-w-3xl"><Panel /></div>
    </>
  );
}
