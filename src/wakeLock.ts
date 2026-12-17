/** The slice of `document` the wake lock watches: the browser drops the lock when the tab hides. */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface ScreenWakeLock {
  /** Hold the screen awake while `wanted` is true; release it when false. */
  setWanted(wanted: boolean): void;
  /** Release the lock and stop listening for visibility changes. */
  dispose(): void;
}

/**
 * Keeps the screen awake while wanted, so a phone on a stand doesn't dim mid-tune.
 * The browser releases the lock whenever the page is hidden, so this asks again when
 * it comes back. Without the Screen Wake Lock API (or if a request is refused, as on
 * low battery) it does nothing: the screen just sleeps as usual.
 */
export function createScreenWakeLock(
  wakeLock: WakeLock | undefined,
  visibility: VisibilitySource,
): ScreenWakeLock {
  let wanted = false;
  let sentinel: WakeLockSentinel | null = null;
  let requesting = false;

  function sync() {
    if (!wakeLock) return;
    if (!wanted) {
      void sentinel?.release();
      sentinel = null;
      return;
    }
    if (sentinel && !sentinel.released) return;
    if (requesting || visibility.visibilityState !== 'visible') return;
    requesting = true;
    wakeLock.request('screen').then(
      (lock) => {
        requesting = false;
        sentinel = lock;
        // Stopped while the request was in flight
        if (!wanted) sync();
      },
      () => {
        requesting = false;
      },
    );
  }

  visibility.addEventListener('visibilitychange', sync);

  return {
    setWanted(next) {
      wanted = next;
      sync();
    },
    dispose() {
      wanted = false;
      sync();
      visibility.removeEventListener('visibilitychange', sync);
    },
  };
}
