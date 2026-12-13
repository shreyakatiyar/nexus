import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useDispatch, useSelector } from 'react-redux';
import { rowSelectionFeature, rowSortingFeature, columnVisibilityFeature, tableFeatures, useTable } from '@tanstack/react-table';
import { Plus, Trash2, UserCheck, UserX } from 'lucide-react';
import { PageHeader } from '@/components/layouts/PageHeader';
import { BulkActionBar, DataTable, Pagination } from '@/components/tables';
import { Button, Card, ConfirmDialog, Dropdown, DropdownItem, EmptyState } from '@/components/ui';
import { PERMISSIONS as P } from '@/constants/permissions';
import { PAGE_SIZES, ROLE_OPTIONS } from '@/constants/users';
import { Users as UsersIcon, ShieldCheck } from 'lucide-react';
import { columnVisibilityChanged, pageSizeChanged, selectTablePrefs } from '@/app/store/tables.slice';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { usePermission } from '@/hooks/usePermission';
import { useUrlTableState } from '@/hooks/useUrlTableState';
import { Can } from '@/features/auth/components/Can';
import { UserCard } from './components/UserCard';
import { UserFormDrawer } from './components/UserFormDrawer';
import { UsersToolbar } from './components/UsersToolbar';
import { userColumns } from './components/columns';
import { queryKeys } from '@/lib/queryKeys';
import { STALE } from '@/services/cachePolicy';
import { NO_USERS, useUsers } from './hooks';
import { usersApi } from './users.api';
import { UsersActionsContext } from './UsersActionsContext';
import { useUserMutations } from './useUserMutations';

// Module scope: Table needs stable feature, option and fallback identities.
const features = tableFeatures({ rowSortingFeature, rowSelectionFeature, columnVisibilityFeature });
const FILTER_KEYS = ['q', 'role', 'status', 'department'];
const DEFAULT_SORT = { id: 'createdAt', desc: true };
const rowId = (user) => user.id;
const canSelectRow = (row) => !row.original.protected;
const apply = (updater, current) => (typeof updater === 'function' ? updater(current) : updater);

export default function UsersPage() {
  const dispatch = useDispatch();
  const prefs = useSelector(selectTablePrefs('users'));
  const url = useUrlTableState({ filterKeys: FILTER_KEYS, defaultSort: DEFAULT_SORT, defaultPageSize: prefs.pageSize });

  const canBulk = [P.USERS_UPDATE, P.USERS_DELETE, P.USERS_ASSIGN_ROLE].map(usePermission).some(Boolean);
  const canUpdate = usePermission(P.USERS_UPDATE);
  const canDelete = usePermission(P.USERS_DELETE);
  const canAssignRole = usePermission(P.USERS_ASSIGN_ROLE);

  const [rowSelection, setRowSelection] = useState({});
  const clearSelection = useCallback(() => setRowSelection({}), []);

  // Hiding the checkbox column for read-only roles is part of the same visibility state.
  const columnVisibility = useMemo(() => ({ ...prefs.columnVisibility, select: canBulk }), [prefs.columnVisibility, canBulk]);

  const { page, pageSize, sorting, filters } = url;
  const params = {
    page, pageSize, sort: sorting[0].id, order: sorting[0].desc ? 'desc' : 'asc',
    q: filters.q, role: filters.role, status: filters.status, department: filters.department,
  };
  const query = useUsers(params);
  const rows = query.data?.data ?? NO_USERS;
  const meta = query.data?.meta;

  // Once a page has loaded, quietly fetch the next so "Next" is instant.
  const qc = useQueryClient();
  const nextPage = meta && page < meta.totalPages && !query.isPlaceholderData ? page + 1 : null;
  const paramsKey = JSON.stringify(params);
  useEffect(() => {
    if (!nextPage) return;
    const next = { ...JSON.parse(paramsKey), page: nextPage };
    qc.prefetchQuery({ queryKey: queryKeys.users.list(next), queryFn: ({ signal }) => usersApi.list(next, signal), staleTime: STALE.prefetch });
  }, [nextPage, paramsKey, qc]);

  const table = useTable({
    features,
    columns: userColumns,
    data: rows,
    getRowId: rowId,
    state: { sorting, rowSelection, columnVisibility },
    onSortingChange: (u) => url.setSorting(apply(u, sorting)),
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: (u) => dispatch(columnVisibilityChanged({ table: 'users', visibility: apply(u, prefs.columnVisibility) })),
    manualSorting: true, // the server sorts; the table only reports clicks
    enableMultiSort: false,
    enableSortingRemoval: false,
    enableRowSelection: canSelectRow,
  });

  // Search commits to the URL after a pause; changing what is listed drops the selection
  // so a bulk action can never touch rows the user can no longer see.
  const commitSearch = useCallback((value) => { url.setFilter('q', value); clearSelection(); }, [url.setFilter, clearSelection]); // eslint-disable-line react-hooks/exhaustive-deps
  const [search, setSearch] = useDebouncedSearch(filters.q, commitSearch);
  const onFilter = (key, value) => { url.setFilter(key, value); clearSelection(); };
  const onClear = () => { url.clearFilters(); clearSelection(); };

  // Create / edit / delete state
  const [form, setForm] = useState({ open: false, user: null });
  const [pendingDelete, setPendingDelete] = useState(null);
  const [bulkDelete, setBulkDelete] = useState(false);
  const mutations = useUserMutations();

  const selectedIds = Object.keys(rowSelection).filter((id) => rowSelection[id]);
  const actions = useMemo(() => ({
    onEdit: (user) => setForm({ open: true, user }),
    onDelete: setPendingDelete,
    onToggleStatus: (user) => mutations.setStatus(user, user.status === 'suspended' ? 'active' : 'suspended'),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);
  // `mutations.setStatus` closes over a stable mutate function, so keeping `actions` stable is safe.

  const bulk = (action, extra) => mutations.runBulk({ action, ids: selectedIds, ...extra }, { onDone: clearSelection });

  const hasFilters = url.activeFilterCount > 0;
  const empty = (
    <EmptyState
      icon={UsersIcon}
      title={hasFilters ? 'No users match your filters' : 'No users yet'}
      description={hasFilters ? 'Try a different search or clear the filters.' : 'Add your first team member to get started.'}
      action={hasFilters
        ? <Button variant="secondary" onClick={onClear}>Clear filters</Button>
        : <Can permission={P.USERS_CREATE}><Button onClick={() => setForm({ open: true, user: null })}><Plus className="size-4" /> Add user</Button></Can>}
    />
  );

  return (
    <UsersActionsContext.Provider value={actions}>
      <PageHeader
        title="Users"
        description="Manage who has access to your workspace."
        actions={
          <Can permission={P.USERS_CREATE}>
            <Button onClick={() => setForm({ open: true, user: null })}><Plus className="size-4" aria-hidden /> Add user</Button>
          </Can>
        }
      />

      <Card className="overflow-hidden">
        <UsersToolbar
          search={search} onSearch={setSearch} filters={filters} onFilter={onFilter}
          activeFilterCount={url.activeFilterCount} onClear={onClear} table={table}
        />
        <div className="border-t border-border">
          <DataTable
            table={table} label="Users" isLoading={query.isLoading} isFetching={query.isFetching}
            error={query.error} onRetry={query.refetch} empty={empty}
            renderCard={(row) => <UserCard row={row} selectable={canBulk} />}
          />
        </div>
        {meta && (
          <Pagination
            page={meta.page} pageSize={meta.pageSize} total={meta.total} totalPages={meta.totalPages}
            pageSizes={PAGE_SIZES} disabled={query.isFetching}
            onPage={url.setPage}
            onPageSize={(size) => { url.setPageSize(size); dispatch(pageSizeChanged({ table: 'users', pageSize: size })); }}
          />
        )}
      </Card>

      <BulkActionBar count={selectedIds.length} onClear={clearSelection}>
        {canUpdate && (
          <>
            <Button variant="secondary" size="sm" disabled={mutations.isBulkPending} onClick={() => bulk('activate')}><UserCheck className="size-4" aria-hidden /> Activate</Button>
            <Button variant="secondary" size="sm" disabled={mutations.isBulkPending} onClick={() => bulk('suspend')}><UserX className="size-4" aria-hidden /> Suspend</Button>
          </>
        )}
        {canAssignRole && (
          <Dropdown
            align="left" className="bottom-full mb-2 mt-0"
            trigger={(p) => <Button variant="secondary" size="sm" disabled={mutations.isBulkPending} {...p}><ShieldCheck className="size-4" aria-hidden /> Set role</Button>}
          >
            {(close) => ROLE_OPTIONS.map((r) => <DropdownItem key={r.value} onClick={() => { close(); bulk('set-role', { role: r.value }); }}>{r.label}</DropdownItem>)}
          </Dropdown>
        )}
        {canDelete && <Button variant="danger" size="sm" disabled={mutations.isBulkPending} onClick={() => setBulkDelete(true)}><Trash2 className="size-4" aria-hidden /> Delete</Button>}
      </BulkActionBar>

      <UserFormDrawer open={form.open} user={form.user} onClose={() => setForm((f) => ({ ...f, open: false }))} />

      <ConfirmDialog
        open={!!pendingDelete} onClose={() => setPendingDelete(null)} loading={mutations.isDeleting}
        title="Delete user?" confirmLabel="Delete user"
        description={pendingDelete && `${pendingDelete.name} will lose access immediately. This cannot be undone.`}
        onConfirm={() => mutations.deleteUser(pendingDelete, { immediate: true, onDone: () => setPendingDelete(null) })}
      />
      <ConfirmDialog
        open={bulkDelete} onClose={() => setBulkDelete(false)} loading={mutations.isBulkPending}
        title={`Delete ${selectedIds.length} users?`} confirmLabel="Delete users"
        description="They will lose access immediately. This cannot be undone."
        onConfirm={() => mutations.runBulk({ action: 'delete', ids: selectedIds }, { onDone: () => { clearSelection(); setBulkDelete(false); } })}
      />
    </UsersActionsContext.Provider>
  );
}
