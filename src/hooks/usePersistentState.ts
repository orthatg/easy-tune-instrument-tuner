import { useCallback, useState } from 'react';
import type { Persisted } from '../persisted';

/** React state backed by a persisted preference: loads once, saves on every set. */
export function usePersistentState<T>(pref: Persisted<T>) {
  const [value, setValue] = useState(() => pref.load());
  const update = useCallback(
    (next: T) => {
      pref.save(next);
      setValue(next);
    },
    [pref],
  );
  return [value, update] as const;
}
