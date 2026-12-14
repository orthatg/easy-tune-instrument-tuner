import type { SampleSource } from './tunerSession';

export const SAMPLE_RATE = 48000;

/**
 * Synthetic SampleSource adapter: a phase-continuous sine wave whose frequency can
 * change mid-session. Drives the debug test tone and the tests; null is silence.
 */
export function sineSource(frequency: number | null) {
  let phase = 0;
  const source: SampleSource & { frequency: number | null; stopped: boolean } = {
    sampleRate: SAMPLE_RATE,
    bufferSize: 4096,
    frequency,
    stopped: false,
    read(buffer) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] = source.frequency === null ? 0 : 0.5 * Math.sin(phase);
        if (source.frequency !== null) phase += (2 * Math.PI * source.frequency) / SAMPLE_RATE;
      }
    },
    stop() {
      source.stopped = true;
    },
  };
  return source;
}

/** Frequency `cents` away from concert A4. */
export const centsFromA4 = (cents: number) => 440 * 2 ** (cents / 1200);
