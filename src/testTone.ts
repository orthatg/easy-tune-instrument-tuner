import { midiToFrequency } from './notes';
import { sineSource } from './sineSource';
import { createTunerSession, type SampleSource } from './tunerSession';

export interface TestToneOptions {
  /** Uniform [0, 1) random source; inject a seeded one for repeatable jitter. */
  random?: () => number;
}

// Pitch drift is an Ornstein–Uhlenbeck process: a random walk pulled back toward
// the note, so it wanders like a player's held note instead of drifting away.
const DRIFT_TIME_CONSTANT_S = 0.4; // how long a wander lasts before it's pulled back
const READ_INTERVAL_S = 0.05; // the session's analysis cadence: one drift step per read
const BREATH_NOISE = 0.01; // broadband noise amplitude, against a 0.5 sine

/**
 * A debug tone source: a tuner session fed by a synthetic sine wave instead of
 * the mic, so the meter's range and hysteresis can be exercised without mic access.
 * With jitter set, the pitch wanders and a little breath noise is added, like a real instrument.
 */
export function createTestTone({ random = Math.random }: TestToneOptions = {}) {
  const sine = sineSource(null);
  let baseFrequency: number | null = null;
  let jitterCents = 0;
  let driftCents = 0;

  const source: SampleSource = {
    sampleRate: sine.sampleRate,
    bufferSize: sine.bufferSize,
    read(buffer) {
      driftCents = stepDrift(driftCents, jitterCents, gaussian(random));
      sine.frequency = baseFrequency === null ? null : baseFrequency * 2 ** (driftCents / 1200);
      sine.read(buffer);
      if (jitterCents > 0 && baseFrequency !== null) {
        for (let i = 0; i < buffer.length; i++) buffer[i] += BREATH_NOISE * (2 * random() - 1);
      }
    },
    stop() {},
  };
  const session = createTunerSession(async () => source);

  return {
    session,
    /** Play `frequency` Hz, starting the session if needed. Retuning while playing is seamless. */
    async play(frequency: number) {
      baseFrequency = frequency;
      await session.start(); // no-op if already listening
    },
    /** Typical pitch wander in cents (the drift's standard deviation); 0 for a pure tone. */
    setJitter(cents: number) {
      jitterCents = Math.max(0, cents);
      if (jitterCents === 0) driftCents = 0;
    },
    stop() {
      session.stop();
      baseFrequency = null;
      driftCents = 0;
    },
  };
}

export type TestTone = ReturnType<typeof createTestTone>;

/** One Ornstein–Uhlenbeck step whose long-run standard deviation is `sigma`. */
function stepDrift(drift: number, sigma: number, noise: number): number {
  const k = READ_INTERVAL_S / DRIFT_TIME_CONSTANT_S;
  return drift - drift * k + sigma * Math.sqrt(2 * k) * noise;
}

/** Standard normal sample via Box–Muller. */
function gaussian(random: () => number): number {
  const u = 1 - random(); // (0, 1], avoids log(0)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
}

/** Concert-pitch frequency of `midi`, pushed `offsetCents` flat (−) or sharp (+). */
export const testToneFrequency = (midi: number, offsetCents: number) =>
  midiToFrequency(midi) * 2 ** (offsetCents / 1200);

/** Concert MIDI notes offered in the debug panel, spanning bass to treble instruments. */
export const TEST_TONE_NOTES: readonly number[] = [40, 45, 55, 60, 69, 76]; // E2 A2 G3 C4 A4 E5
