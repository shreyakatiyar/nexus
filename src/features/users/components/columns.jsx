import { createColumnHelper } from '@tanstack/react-table';
import { Checkbox } from '@/components/ui';
import { formatDate, formatRelative } from '@/utils/format';
import { RoleBadge, StatusBadge } from './Badges';
import { NameCell } from './NameCell';
import { RowActions } from './RowActions';

const helper = createColumnHelper();

// Defined once at module scope: TanStack Table needs stable column identity.
export const userColumns = [
  helper.display({
    id: 'select',
    enableHiding: false,
    enableSorting: false,
    meta: { width: 44, label: 'Select' },
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        checked={table.getIsAllPageRowsSelected()} indeterminate={table.getIsSomePageRowsSelected()}
        onChange={table.getToggleAllPageRowsSelectedHandler()}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={`Select ${row.original.name}`} checked={row.getIsSelected()} disabled={!row.getCanSelect()}
        title={row.getCanSelect() ? undefined : 'Protected demo account'} onChange={row.getToggleSelectedHandler()}
      />
    ),
  }),
  helper.accessor('name', {
    header: 'Name', enableHiding: false, meta: { width: 230, label: 'Name' },
    cell: ({ row }) => <NameCell user={row.original} />,
  }),
  helper.accessor('email', {
    header: 'Email', meta: { width: 250, label: 'Email (separate column)', className: 'text-muted' },
  }),
  helper.accessor('role', {
    header: 'Role', meta: { width: 104, label: 'Role' }, cell: ({ getValue }) => <RoleBadge role={getValue()} />,
  }),
  helper.accessor('status', {
    header: 'Status', meta: { width: 116, label: 'Status' }, cell: ({ getValue }) => <StatusBadge status={getValue()} />,
  }),
  helper.accessor('department', {
    header: 'Department', meta: { width: 140, label: 'Department' },
  }),
  helper.accessor('createdAt', {
    header: 'Joined', meta: { width: 116, label: 'Joined', className: 'text-muted' }, cell: ({ getValue }) => formatDate(getValue()),
  }),
  helper.accessor('lastActiveAt', {
    header: 'Last active', meta: { width: 130, label: 'Last active', className: 'text-muted' },
    cell: ({ getValue }) => (getValue() ? formatRelative(getValue()) : 'Never'),
  }),
  helper.display({
    id: 'actions',
    enableHiding: false,
    enableSorting: false,
    meta: { width: 52, align: 'right', label: 'Actions' },
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => <RowActions user={row.original} />,
  }),
];
