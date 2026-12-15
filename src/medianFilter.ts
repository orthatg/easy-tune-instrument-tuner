/**
 * Running median over the last `size` readings. Drops a lone outlier (an octave
 * jump, a transient spike) that an average would smear across several frames.
 * A real change shows up once it fills more than half the window.
 */
export function createMedianFilter(size: number) {
  let window: number[] = [];
  return {
    /** Add a reading and return the median of the current window. */
    push(value: number): number {
      window.push(value);
      if (window.length > size) window.shift();
      const sorted = [...window].sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)];
    },
    reset() {
      window = [];
    },
  };
}
