import { Search, X } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import { ColumnVisibilityMenu } from '@/components/tables';
import { DEPARTMENTS, ROLE_OPTIONS, USER_STATUSES } from '@/constants/users';

export function UsersToolbar({ search, onSearch, filters, onFilter, activeFilterCount, onClear, table }) {
  return (
    <div className="flex flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-center">
      <div className="min-w-0 flex-1 lg:max-w-sm">
        <Input
          icon={Search} type="search" value={search} onChange={(e) => onSearch(e.target.value)}
          placeholder="Search by name or email" aria-label="Search users" autoComplete="off"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
        <Select aria-label="Filter by role" value={filters.role} onChange={(e) => onFilter('role', e.target.value)} className="lg:w-36">
          <option value="">All roles</option>
          {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </Select>
        <Select aria-label="Filter by status" value={filters.status} onChange={(e) => onFilter('status', e.target.value)} className="lg:w-36">
          <option value="">All statuses</option>
          {USER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
        <Select aria-label="Filter by department" value={filters.department} onChange={(e) => onFilter('department', e.target.value)} className="col-span-2 sm:col-span-1 lg:w-40">
          <option value="">All departments</option>
          {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
        </Select>
      </div>
      <div className="flex items-center gap-2 lg:ml-auto">
        {(activeFilterCount > 0 || search) && (
          <Button variant="ghost" size="sm" onClick={onClear}><X className="size-4" aria-hidden /> Clear</Button>
        )}
        <div className="hidden md:block"><ColumnVisibilityMenu table={table} /></div>
      </div>
    </div>
  );
}
