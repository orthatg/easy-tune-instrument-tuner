import { useEffect } from 'react';
import { createScreenWakeLock } from '../wakeLock';

/** Keep the screen awake while `active` is true. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const lock = createScreenWakeLock(navigator.wakeLock, document);
    lock.setWanted(true);
    return () => lock.dispose();
  }, [active]);
}
