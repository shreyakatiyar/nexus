import { useEffect, useRef, useState } from 'react';
import { useDebounce } from './useDebounce';

/**
 * A search box whose value is committed to external state (the URL) after a pause.
 * Typing stays instant; external changes (Clear filters, back button) update the box,
 * and the two directions never overwrite each other mid-typing.
 */
export function useDebouncedSearch(committed, onCommit, delay = 350) {
  const [value, setValue] = useState(committed);
  const pushed = useRef(committed);
  const debounced = useDebounce(value, delay);

  useEffect(() => {
    if (debounced !== pushed.current) {
      pushed.current = debounced;
      onCommit(debounced);
    }
  }, [debounced, onCommit]);

  useEffect(() => {
    if (committed !== pushed.current) {
      pushed.current = committed;
      setValue(committed);
    }
  }, [committed]);

  return [value, setValue];
}
