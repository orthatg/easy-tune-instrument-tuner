import { useSyncExternalStore } from 'react';
import type { TunerSession, TunerSnapshot } from '../tunerSession';

/** Subscribe a component to the tuner session's snapshot. */
export function useTuner(session: TunerSession): TunerSnapshot {
  return useSyncExternalStore(session.subscribe, session.getSnapshot);
}
