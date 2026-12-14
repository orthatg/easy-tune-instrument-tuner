import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { persisted } from './persisted';

/** In-memory stand-in for window.localStorage. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

let storage: Storage;
beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const countPref = () => persisted('count', (raw) => (typeof raw === 'number' ? raw : 0));

describe('persisted preference', () => {
  it('loads back what was saved', () => {
    countPref().save(7);
    expect(countPref().load()).toBe(7);
  });

  it('passes values stored before JSON encoding through as plain strings', () => {
    storage.setItem('instrument', 'Bb');
    const pref = persisted('instrument', (raw) => raw);
    expect(pref.load()).toBe('Bb');
  });

  it('falls back to defaults when storage is unavailable', () => {
    const broken = memoryStorage();
    broken.getItem = () => {
      throw new Error('SecurityError');
    };
    broken.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    vi.stubGlobal('localStorage', broken);

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(() => countPref().save(3)).not.toThrow();
    expect(countPref().load()).toBe(0);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('count'), expect.any(Error));
    warn.mockRestore();
  });
});
