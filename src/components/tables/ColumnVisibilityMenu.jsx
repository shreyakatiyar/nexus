import { Columns3 } from 'lucide-react';
import { Button, Checkbox, Dropdown } from '@/components/ui';

/** Lists every hideable column with a checkbox. Stays open so several can be toggled at once. */
export function ColumnVisibilityMenu({ table }) {
  const columns = table.getAllLeafColumns().filter((c) => c.getCanHide());
  return (
    <Dropdown
      className="w-56 p-2"
      trigger={(p) => (
        <Button variant="secondary" aria-label="Choose columns" {...p}>
          <Columns3 className="size-4 text-muted" aria-hidden /> <span className="hidden sm:inline">Columns</span>
        </Button>
      )}
    >
      {() => (
        <fieldset>
          <legend className="px-2 pt-1 pb-2 text-xs font-medium text-muted">Show columns</legend>
          {columns.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm hover:bg-surface-muted">
              <Checkbox checked={c.getIsVisible()} onChange={c.getToggleVisibilityHandler()} />
              {c.columnDef.meta?.label ?? c.id}
            </label>
          ))}
        </fieldset>
      )}
    </Dropdown>
  );
}
