import { useState } from 'react';
import { Mail, Search, Trash2, Users } from 'lucide-react';
import { PageHeader } from '@/components/layouts/PageHeader';
import {
  Avatar, Badge, Button, Card, CardBody, CardHeader, Checkbox, ConfirmDialog, Drawer, Dropdown,
  DropdownItem, EmptyState, ErrorState, FormField, Input, Modal, Select, Skeleton, Switch, Tabs,
  Textarea,
} from '@/components/ui';
import { toast } from '@/lib/toast';

function Section({ title, children }) {
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody className="pt-0 sm:pt-0">{children}</CardBody>
    </Card>
  );
}

const SWATCHES = [
  ['bg-bg', 'bg'], ['bg-surface', 'surface'], ['bg-surface-muted', 'surface-muted'], ['bg-brand', 'brand'],
  ['bg-success', 'success'], ['bg-warning', 'warning'], ['bg-danger', 'danger'], ['bg-info', 'info'],
];

export default function DesignSystemPage() {
  const [tab, setTab] = useState('one');
  const [on, setOn] = useState(true);
  const [checked, setChecked] = useState(false);
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [confirm, setConfirm] = useState(false);

  return (
    <>
      <PageHeader title="Design system" description="Living reference for tokens and UI primitives. Visible in development only." />
      <div className="space-y-6">
        <Section title="Colors">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map(([cls, name]) => (
              <div key={name}>
                <div className={`${cls} h-12 rounded-lg border border-border`} />
                <p className="mt-1.5 text-xs text-muted">{name}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="subtle">Subtle</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger"><Trash2 className="size-4" /> Danger</Button>
            <Button loading>Loading</Button>
            <Button disabled>Disabled</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
          </div>
        </Section>

        <Section title="Form controls">
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Search" hint="Icon input">{(p) => <Input icon={Search} placeholder="Search…" {...p} />}</FormField>
            <FormField label="Email" error="Enter a valid email address" required>
              {(p) => <Input icon={Mail} defaultValue="not-an-email" {...p} />}
            </FormField>
            <FormField label="Role">
              {(p) => <Select {...p}><option>Admin</option><option>Manager</option><option>Viewer</option></Select>}
            </FormField>
            <FormField label="Disabled">{(p) => <Input disabled defaultValue="Read only" {...p} />}</FormField>
            <FormField label="Notes" className="md:col-span-2">{(p) => <Textarea placeholder="Write something…" {...p} />}</FormField>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)} /> Checkbox</label>
            <label className="flex items-center gap-3 text-sm"><Switch checked={on} onChange={setOn} label="Toggle" /> Switch</label>
          </div>
        </Section>

        <Section title="Badges & avatars">
          <div className="flex flex-wrap items-center gap-3">
            <Badge>Neutral</Badge><Badge tone="brand">Brand</Badge><Badge tone="success" dot>Active</Badge>
            <Badge tone="warning" dot>Pending</Badge><Badge tone="danger" dot>Suspended</Badge><Badge tone="info">Info</Badge>
            <Avatar name="Ada Lovelace" size="sm" /><Avatar name="Grace Hopper" /><Avatar name="Alan Turing" size="lg" /><Avatar name="Linus T" size="xl" />
          </div>
        </Section>

        <Section title="Tabs, menus & overlays">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: 'one', label: 'Overview' }, { value: 'two', label: 'Billing' }, { value: 'three', label: 'Security' }]} />
          <p className="mt-3 text-sm text-muted">Active tab: {tab}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Dropdown align="left" trigger={(p) => <Button variant="secondary" {...p}>Menu</Button>}>
              {(close) => (<><DropdownItem icon={Users} onClick={close}>Invite</DropdownItem><DropdownItem icon={Trash2} danger onClick={close}>Delete</DropdownItem></>)}
            </Dropdown>
            <Button variant="secondary" onClick={() => setModal(true)}>Modal</Button>
            <Button variant="secondary" onClick={() => setDrawer(true)}>Drawer</Button>
            <Button variant="secondary" onClick={() => setConfirm(true)}>Confirm</Button>
            <Button variant="secondary" onClick={() => toast.success('Saved', 'Your changes were saved.')}>Success toast</Button>
            <Button variant="secondary" onClick={() => toast.error('Failed', 'The server returned an error.')}>Error toast</Button>
          </div>
        </Section>

        <Section title="Loading, empty & error states">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-3"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-20" /><Skeleton className="h-4 w-1/2" /></div>
            <EmptyState title="No users found" description="Try adjusting your filters." action={<Button size="sm">Clear filters</Button>} />
            <ErrorState error={new Error('Network request failed')} onRetry={() => toast.info('Retrying…')} />
          </div>
        </Section>
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title="Example modal" description="Esc, backdrop click and focus trap all work."
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancel</Button><Button onClick={() => setModal(false)}>Save</Button></>}>
        <p className="text-sm text-muted">Dialogs render as bottom sheets on phones and centered cards on larger screens.</p>
      </Modal>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Example drawer" description="Used for create/edit forms.">
        <FormField label="Name">{(p) => <Input {...p} />}</FormField>
      </Drawer>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => setConfirm(false)}
        title="Delete user?" description="This action cannot be undone." confirmLabel="Delete" />
    </>
  );
}
