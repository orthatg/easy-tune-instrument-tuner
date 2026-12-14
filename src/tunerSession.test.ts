import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTunerSession, type SampleSource } from './tunerSession';

const SAMPLE_RATE = 48000;
const BUFFER_SIZE = 4096;

/** Test adapter: a phase-continuous sine wave whose frequency can change mid-session. */
function sineSource(frequency: number | null) {
  let phase = 0;
  const source: SampleSource & { frequency: number | null; stopped: boolean } = {
    sampleRate: SAMPLE_RATE,
    bufferSize: BUFFER_SIZE,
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

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const startedSession = async (source: SampleSource) => {
  const session = createTunerSession(async () => source, { now: () => Date.now() });
  await session.start();
  return session;
};

describe('tuner session', () => {
  it('reports the frequency of a steady tone once listening', async () => {
    const session = await startedSession(sineSource(440));
    vi.advanceTimersByTime(100);

    const snap = session.getSnapshot();
    expect(snap.status).toBe('listening');
    expect(snap.sampleRate).toBe(SAMPLE_RATE);
    expect(snap.frequency).toBeCloseTo(440, 0);
  });

  it('holds the last note briefly after the sound stops, then clears it', async () => {
    const source = sineSource(440);
    const session = await startedSession(source);
    vi.advanceTimersByTime(100);

    source.frequency = null;
    vi.advanceTimersByTime(400);
    expect(session.getSnapshot().frequency).toBeCloseTo(440, 0);

    vi.advanceTimersByTime(400);
    expect(session.getSnapshot().frequency).toBeNull();
  });

  it('stop releases the source and returns to idle with no note', async () => {
    const source = sineSource(440);
    const session = await startedSession(source);
    vi.advanceTimersByTime(100);

    session.stop();
    vi.advanceTimersByTime(100);

    expect(source.stopped).toBe(true);
    expect(session.getSnapshot()).toMatchObject({ status: 'idle', frequency: null });
  });

  it('reports an error when the source cannot be opened', async () => {
    const session = createTunerSession(() => Promise.reject(new Error('Permission denied')));
    await session.start();

    expect(session.getSnapshot()).toMatchObject({ status: 'error', error: 'Permission denied' });
  });

  it('stopping while the source is still opening releases it once it arrives', async () => {
    const source = sineSource(440);
    let resolveOpen!: (s: SampleSource) => void;
    const session = createTunerSession(() => new Promise((r) => (resolveOpen = r)));

    const starting = session.start();
    session.stop();
    resolveOpen(source);
    await starting;
    vi.advanceTimersByTime(100);

    expect(source.stopped).toBe(true);
    expect(session.getSnapshot()).toMatchObject({ status: 'idle', frequency: null });
  });
});
