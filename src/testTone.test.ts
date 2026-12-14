import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestTone, testToneFrequency } from './testTone';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('test tone', () => {
  it('plays a frequency through a tuner session without opening the mic', async () => {
    const tone = createTestTone();
    await tone.play(440);
    vi.advanceTimersByTime(100);

    expect(tone.session.getSnapshot()).toMatchObject({ status: 'listening' });
    expect(tone.session.getSnapshot().frequency).toBeCloseTo(440, 0);
  });

  it('retunes live to a note pushed sharp or flat by an offset', async () => {
    const tone = createTestTone();
    await tone.play(testToneFrequency(69, 0)); // A4
    vi.advanceTimersByTime(100);

    await tone.play(testToneFrequency(45, -20)); // A2, 20 cents flat
    vi.advanceTimersByTime(100);

    // 110 Hz · 2^(−20/1200) ≈ 108.73 Hz
    expect(tone.session.getSnapshot().frequency).toBeCloseTo(108.73, 0);
  });

  it('stop returns the session to idle', async () => {
    const tone = createTestTone();
    await tone.play(440);
    vi.advanceTimersByTime(100);

    tone.stop();
    expect(tone.session.getSnapshot()).toMatchObject({ status: 'idle', frequency: null });
  });
});
