/** A user preference kept in localStorage. */
export interface Persisted<T> {
  load(): T;
  save(value: T): void;
}

/**
 * `parse` turns whatever is stored into a valid value, supplying defaults
 * for anything missing or out of range. `encode` picks what gets stored.
 */
export function persisted<T>(
  key: string,
  parse: (raw: unknown) => T,
  encode: (value: T) => unknown = (value) => value,
): Persisted<T> {
  return {
    load() {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(key);
      } catch (err) {
        // Storage blocked (private mode, sandboxed iframe): use defaults
        console.warn(`Couldn't read preference "${key}"; using defaults.`, err);
      }
      return parse(decode(stored));
    },
    save(value) {
      try {
        localStorage.setItem(key, JSON.stringify(encode(value)));
      } catch (err) {
        // Storage full or blocked: the preference just won't survive a reload
        console.warn(`Couldn't save preference "${key}"; it won't survive a reload.`, err);
      }
    },
  };
}

function decode(stored: string | null): unknown {
  if (stored === null) return undefined;
  try {
    return JSON.parse(stored);
  } catch {
    return stored; // written as a bare string before values were JSON-encoded
  }
}
