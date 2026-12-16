import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestTone, testToneFrequency } from './testTone';

/** Deterministic PRNG (mulberry32) so jitter tests are repeatable. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cents of each reported frequency relative to `hz`, sampled every analysis tick for `ms`. */
function collectCents(tone: ReturnType<typeof createTestTone>, hz: number, ms: number) {
  const cents: number[] = [];
  for (let t = 0; t < ms; t += 50) {
    vi.advanceTimersByTime(50);
    const f = tone.session.getSnapshot().frequency;
    if (f !== null) cents.push(1200 * Math.log2(f / hz));
  }
  return cents;
}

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
    vi.advanceTimersByTime(150); // the session's median needs 3 new readings to follow a change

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

  it('with jitter, wanders around the note like a held note on a real instrument', async () => {
    const tone = createTestTone({ random: seeded(7) });
    tone.setJitter(8);
    await tone.play(440);

    const cents = collectCents(tone, 440, 5000);
    const mean = cents.reduce((a, b) => a + b, 0) / cents.length;
    const spread = Math.max(...cents) - Math.min(...cents);

    expect(cents.length).toBeGreaterThan(90); // still detected as a clean pitch
    expect(spread).toBeGreaterThan(8); // it actually moves
    expect(Math.max(...cents.map(Math.abs))).toBeLessThan(32); // but stays within ~4σ
    expect(Math.abs(mean)).toBeLessThan(5); // centered on the note
  });

  it('without jitter, holds the exact pitch', async () => {
    const tone = createTestTone({ random: seeded(7) });
    await tone.play(440);

    const cents = collectCents(tone, 440, 1000);
    expect(Math.max(...cents.map(Math.abs))).toBeLessThan(0.5);
  });
});
