import { midiToFrequency } from './notes';
import { sineSource } from './sineSource';
import { createTunerSession } from './tunerSession';

/**
 * A debug tone source: a tuner session fed by a synthetic sine wave instead of
 * the mic, so the meter's range and hysteresis can be exercised without mic access.
 */
export function createTestTone() {
  const source = sineSource(null);
  const session = createTunerSession(async () => source);

  return {
    session,
    /** Play `frequency` Hz, starting the session if needed. Retuning while playing is seamless. */
    async play(frequency: number) {
      source.frequency = frequency;
      await session.start(); // no-op if already listening
    },
    stop() {
      session.stop();
      source.frequency = null;
    },
  };
}

export type TestTone = ReturnType<typeof createTestTone>;

/** Concert-pitch frequency of `midi`, pushed `offsetCents` flat (−) or sharp (+). */
export const testToneFrequency = (midi: number, offsetCents: number) =>
  midiToFrequency(midi) * 2 ** (offsetCents / 1200);

/** Concert MIDI notes offered in the debug panel, spanning bass to treble instruments. */
export const TEST_TONE_NOTES: readonly number[] = [40, 45, 55, 60, 69, 76]; // E2 A2 G3 C4 A4 E5
