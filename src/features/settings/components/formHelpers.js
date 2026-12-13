import { useEffect } from 'react';

/** Maps `{ field: message }` from a 422 onto the form. Returns true when it handled something. */
export function applyServerErrors(error, setError) {
  const entries = Object.entries(error?.fields ?? {});
  entries.forEach(([name, message]) => setError(name, { message }));
  return entries.length > 0;
}

/** Reset the form to server data whenever it arrives or changes. */
export function useResetOnData(reset, data, map) {
  useEffect(() => { if (data) reset(map(data)); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
}
