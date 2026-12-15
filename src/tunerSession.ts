import { createMedianFilter } from './medianFilter';
import { detectPitch } from './pitchDetector';

/** Where the session gets audio from. Mic in production, synthetic tones in tests. */
export interface SampleSource {
  sampleRate: number;
  bufferSize: number;
  /** Fill `buffer` with the most recent time-domain samples. */
  read(buffer: Float32Array): void;
  stop(): void;
}

export type TunerStatus = 'idle' | 'starting' | 'listening' | 'error';

export interface TunerSnapshot {
  status: TunerStatus;
  sampleRate: number | null;
  error: string | null;
  /** Concert-pitch frequency of the current note, or null when nothing is heard. */
  frequency: number | null;
}

export interface TunerSessionOptions {
  intervalMs?: number;
  minClarity?: number;
  /** Keep the last note this long after sound stops. */
  holdMs?: number;
  /** Median over this many clear readings, so a lone octave jump never reaches the display. */
  medianWindow?: number;
  now?: () => number;
}

export function createTunerSession(
  openSource: () => Promise<SampleSource>,
  {
    intervalMs = 50,
    minClarity = 0.85,
    holdMs = 600,
    medianWindow = 5,
    now = () => performance.now(),
  }: TunerSessionOptions = {},
) {
  let snapshot: TunerSnapshot = { status: 'idle', sampleRate: null, error: null, frequency: null };
  const listeners = new Set<() => void>();
  let source: SampleSource | null = null;
  let buffer: Float32Array<ArrayBuffer> | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let lastHeardAt = 0;
  const median = createMedianFilter(medianWindow);
  let generation = 0; // bumped by stop() so a start() still awaiting its source can tell it was cancelled

  function update(patch: Partial<TunerSnapshot>) {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((l) => l());
  }

  function analyze() {
    if (!source || !buffer) return;
    source.read(buffer);
    const result = detectPitch(buffer, source.sampleRate);
    const t = now();
    if (result && result.clarity > minClarity) {
      lastHeardAt = t;
      update({ frequency: median.push(result.frequency) });
    } else if (snapshot.frequency !== null && t - lastHeardAt > holdMs) {
      median.reset();
      update({ frequency: null });
    }
  }

  async function start() {
    if (snapshot.status === 'starting' || snapshot.status === 'listening') return;
    const myGeneration = ++generation;
    update({ status: 'starting', error: null });
    let opened: SampleSource;
    try {
      opened = await openSource();
    } catch (err) {
      if (myGeneration === generation) {
        update({ status: 'error', error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }
    if (myGeneration !== generation) {
      opened.stop();
      return;
    }
    source = opened;
    buffer = new Float32Array(source.bufferSize);
    timer = setInterval(analyze, intervalMs);
    update({ status: 'listening', sampleRate: source.sampleRate });
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start,
    stop() {
      generation++;
      clearInterval(timer);
      source?.stop();
      source = null;
      buffer = null;
      median.reset();
      update({ status: 'idle', sampleRate: null, frequency: null });
    },
  };
}

export type TunerSession = ReturnType<typeof createTunerSession>;
