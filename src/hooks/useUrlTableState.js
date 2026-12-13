import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Table state (page, page size, sort, search and filters) lives in the URL, so a view survives
 * reloads, the back button and sharing. Defaults are left out of the URL to keep it short.
 * Changing a filter or the search returns to page 1.
 */
export function useUrlTableState({ filterKeys, defaultSort, defaultPageSize }) {
  const [sp, setSp] = useSearchParams();

  const state = useMemo(() => {
    const page = Math.max(1, parseInt(sp.get('page') ?? '1', 10) || 1);
    const size = parseInt(sp.get('pageSize') ?? '', 10);
    const filters = Object.fromEntries(filterKeys.map((k) => [k, sp.get(k) ?? '']));
    const sortId = sp.get('sort') || defaultSort.id;
    const desc = sp.get('order') ? sp.get('order') === 'desc' : sp.get('sort') ? false : defaultSort.desc;
    return { page, pageSize: size > 0 ? size : defaultPageSize, filters, sorting: [{ id: sortId, desc }] };
  }, [sp, filterKeys, defaultSort.id, defaultSort.desc, defaultPageSize]);

  const update = useCallback((mutate) => {
    // Read the live URL, not the last render's copy: router updates are not queued like setState,
    // so two changes in one tick (a filter click and a debounced search) would otherwise clobber each other.
    const next = new URLSearchParams(window.location.search);
    mutate(next);
    setSp(next, { replace: true });
  }, [setSp]);

  const setFilter = useCallback((key, value) => update((n) => {
    if (value) n.set(key, value); else n.delete(key);
    n.delete('page');
  }), [update]);

  const setPage = useCallback((page) => update((n) => { if (page > 1) n.set('page', String(page)); else n.delete('page'); }), [update]);

  const setPageSize = useCallback((size) => update((n) => {
    if (size === defaultPageSize) n.delete('pageSize'); else n.set('pageSize', String(size));
    n.delete('page');
  }), [update, defaultPageSize]);

  const setSorting = useCallback((sorting) => update((n) => {
    const [s] = sorting;
    if (!s || (s.id === defaultSort.id && s.desc === defaultSort.desc)) { n.delete('sort'); n.delete('order'); }
    else { n.set('sort', s.id); n.set('order', s.desc ? 'desc' : 'asc'); }
    n.delete('page');
  }), [update, defaultSort.id, defaultSort.desc]);

  const clearFilters = useCallback(() => update((n) => { filterKeys.forEach((k) => n.delete(k)); n.delete('page'); }), [update, filterKeys]);

  const activeFilterCount = filterKeys.filter((k) => state.filters[k]).length;
  return { ...state, setFilter, setPage, setPageSize, setSorting, clearFilters, activeFilterCount };
}
