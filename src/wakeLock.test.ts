import { describe, expect, it } from 'vitest';
import { createScreenWakeLock, type VisibilitySource } from './wakeLock';

/** A fake Screen Wake Lock API that records requests and can drop its lock like a hidden tab does. */
function fakeWakeLock({ refuse = false } = {}) {
  const held: { released: boolean }[] = [];
  let requests = 0;
  const api = {
    async request() {
      requests++;
      if (refuse) throw new DOMException('Refused', 'NotAllowedError');
      const sentinel = {
        released: false,
        type: 'screen' as const,
        async release() {
          sentinel.released = true;
        },
      };
      held.push(sentinel);
      return sentinel as unknown as WakeLockSentinel;
    },
  } as unknown as WakeLock;
  return {
    api,
    get requests() {
      return requests;
    },
    /** Whether any lock is currently held. */
    get isHeld() {
      return held.some((s) => !s.released);
    },
    /** What the browser does on hide: drop the lock without being asked. */
    dropAll() {
      for (const s of held) s.released = true;
    },
  };
}

function fakeVisibility(initial: DocumentVisibilityState = 'visible') {
  const listeners = new Set<() => void>();
  const source = {
    visibilityState: initial,
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  return {
    source: source as VisibilitySource,
    get listenerCount() {
      return listeners.size;
    },
    set(state: DocumentVisibilityState) {
      source.visibilityState = state;
      for (const l of listeners) l();
    },
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('createScreenWakeLock', () => {
  it('holds the screen awake while wanted and releases it when not', async () => {
    const lock = fakeWakeLock();
    const wake = createScreenWakeLock(lock.api, fakeVisibility().source);
    wake.setWanted(true);
    await flush();
    expect(lock.isHeld).toBe(true);
    wake.setWanted(false);
    await flush();
    expect(lock.isHeld).toBe(false);
  });

  it('asks again when the page comes back after the browser dropped the lock', async () => {
    const lock = fakeWakeLock();
    const visibility = fakeVisibility();
    const wake = createScreenWakeLock(lock.api, visibility.source);
    wake.setWanted(true);
    await flush();
    visibility.set('hidden');
    lock.dropAll();
    await flush();
    expect(lock.isHeld).toBe(false);
    visibility.set('visible');
    await flush();
    expect(lock.isHeld).toBe(true);
    expect(lock.requests).toBe(2);
  });

  it('waits until the page is visible before asking', async () => {
    const lock = fakeWakeLock();
    const visibility = fakeVisibility('hidden');
    const wake = createScreenWakeLock(lock.api, visibility.source);
    wake.setWanted(true);
    await flush();
    expect(lock.requests).toBe(0);
    visibility.set('visible');
    await flush();
    expect(lock.isHeld).toBe(true);
  });

  it('releases a lock that arrives after it stopped being wanted', async () => {
    const lock = fakeWakeLock();
    const wake = createScreenWakeLock(lock.api, fakeVisibility().source);
    wake.setWanted(true);
    wake.setWanted(false);
    await flush();
    expect(lock.isHeld).toBe(false);
  });

  it('does not ask twice while a request is in flight', async () => {
    const lock = fakeWakeLock();
    const wake = createScreenWakeLock(lock.api, fakeVisibility().source);
    wake.setWanted(true);
    wake.setWanted(true);
    await flush();
    expect(lock.requests).toBe(1);
  });

  it('carries on without a lock when the request is refused', async () => {
    const lock = fakeWakeLock({ refuse: true });
    const wake = createScreenWakeLock(lock.api, fakeVisibility().source);
    wake.setWanted(true);
    await flush();
    expect(lock.isHeld).toBe(false);
    expect(() => wake.setWanted(false)).not.toThrow();
  });

  it('does nothing where the API is missing', () => {
    const wake = createScreenWakeLock(undefined, fakeVisibility().source);
    expect(() => wake.setWanted(true)).not.toThrow();
  });

  it('releases the lock and stops listening on dispose', async () => {
    const lock = fakeWakeLock();
    const visibility = fakeVisibility();
    const wake = createScreenWakeLock(lock.api, visibility.source);
    wake.setWanted(true);
    await flush();
    wake.dispose();
    await flush();
    expect(lock.isHeld).toBe(false);
    expect(visibility.listenerCount).toBe(0);
  });
});
