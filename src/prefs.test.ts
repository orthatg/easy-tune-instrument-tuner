import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { meterSettingsPref, transpositionPref } from './prefs';
import { DEFAULT_METER_SETTINGS } from './meterSettings';

const data = new Map<string, string>();
beforeEach(() => {
  data.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('transposition preference', () => {
  it('defaults to concert pitch', () => {
    expect(transpositionPref.load().id).toBe('C');
  });

  it('round-trips a chosen instrument key', () => {
    transpositionPref.save({ id: 'F', label: 'F (French Horn)', semitoneOffset: 7 });
    expect(transpositionPref.load().semitoneOffset).toBe(7);
  });

  it('still reads a key saved by earlier versions as a bare id', () => {
    data.set('tuner.transposition', 'Bb');
    expect(transpositionPref.load().semitoneOffset).toBe(2);
  });

  it('falls back to concert pitch for an unknown key', () => {
    data.set('tuner.transposition', '"G"');
    expect(transpositionPref.load().id).toBe('C');
  });
});

describe('meter settings preference', () => {
  it('defaults when nothing is stored', () => {
    expect(meterSettingsPref.load()).toEqual(DEFAULT_METER_SETTINGS);
  });

  it('clamps out-of-range values and fills in missing ones', () => {
    data.set('tuner.meterSettings', JSON.stringify({ barsPerSide: 99, centsPerBar: 'wide' }));
    expect(meterSettingsPref.load()).toEqual({ ...DEFAULT_METER_SETTINGS, barsPerSide: 10 });
  });
});
