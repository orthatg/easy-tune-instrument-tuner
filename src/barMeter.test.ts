import { describe, expect, it } from 'vitest';
import { INITIAL_METER_STATE, barTones, isInTune, pitchSlot, stepMeter, type MeterState } from './barMeter';
import { DEFAULT_METER_SETTINGS, type MeterSettings } from './meterSettings';

const FRAME_MS = 16;

/** Feed a steady reading for `ms` of animation frames. */
function settle(
  state: MeterState,
  cents: number | null,
  ms = 1000,
  settings: MeterSettings = DEFAULT_METER_SETTINGS,
): MeterState {
  for (let t = 0; t < ms; t += FRAME_MS) state = stepMeter(state, cents, FRAME_MS, settings);
  return state;
}

describe('bar meter', () => {
  it('settles a steady reading onto its 10-cent bar', () => {
    expect(settle(INITIAL_METER_STATE, 23).activeBar).toBe(2);
    expect(settle(INITIAL_METER_STATE, -38).activeBar).toBe(-4);
  });

  it('stays on the current bar until the reading is past its edge plus the hysteresis margin', () => {
    const onBar1 = settle(INITIAL_METER_STATE, 10);
    expect(onBar1.activeBar).toBe(1);

    // Bar 1 spans 5–15¢; with 2¢ hysteresis it holds until beyond 17¢
    expect(settle(onBar1, 16.5).activeBar).toBe(1);
    expect(settle(onBar1, 3.5).activeBar).toBe(1);
    expect(settle(onBar1, 18).activeBar).toBe(2);
    expect(settle(onBar1, 2).activeBar).toBe(0);
  });

  it('eases toward a sudden jump instead of snapping to it in one frame', () => {
    const oneFrame = stepMeter(INITIAL_METER_STATE, 40, FRAME_MS, DEFAULT_METER_SETTINGS);
    expect(oneFrame.activeBar).toBeLessThan(2);
    expect(settle(INITIAL_METER_STATE, 40).activeBar).toBe(4);
  });

  it('pins readings beyond the outermost bar to that bar', () => {
    const settings = { ...DEFAULT_METER_SETTINGS, barsPerSide: 3 };
    expect(settle(INITIAL_METER_STATE, 49, 1000, settings).activeBar).toBe(3);
    expect(settle(INITIAL_METER_STATE, -49, 1000, settings).activeBar).toBe(-3);
  });

  it('keeps the lit bar on the meter when the bar count shrinks mid-reading', () => {
    const atEdge = settle(INITIAL_METER_STATE, 48); // bar 5 of 5
    const fewer = { ...DEFAULT_METER_SETTINGS, barsPerSide: 3 };
    expect(stepMeter(atEdge, 48, FRAME_MS, fewer).activeBar).toBe(3);
  });

  it('lights no bar when there is no reading', () => {
    const playing = settle(INITIAL_METER_STATE, 23);
    expect(settle(playing, null, FRAME_MS).activeBar).toBeNull();
  });

  it('lights the active bar and trails the bars between it and center', () => {
    expect(barTones(3, 2)).toEqual(['off', 'off', 'off', 'off', 'trail', 'lit', 'off']);
    expect(barTones(3, -1)).toEqual(['off', 'off', 'lit', 'off', 'off', 'off', 'off']);
    expect(barTones(2, 0)).toEqual(['off', 'off', 'lit', 'off', 'off']);
    expect(barTones(2, null)).toEqual(['off', 'off', 'off', 'off', 'off']);
  });

  it('draws a bar beyond the current count on the edge, so a shrink never flashes a wrong meter', () => {
    expect(barTones(3, 5)).toEqual(['off', 'off', 'off', 'off', 'trail', 'trail', 'lit']);
    expect(barTones(3, -5)).toEqual(['lit', 'trail', 'trail', 'off', 'off', 'off', 'off']);
  });

  it('is in tune exactly when the center bar is lit, following the bar width', () => {
    const narrow = { ...DEFAULT_METER_SETTINGS, centsPerBar: 6 };
    // Bar 0 at 6¢/bar spans ±3¢, widened to ±5¢ by hysteresis while it's lit
    expect(isInTune(settle(INITIAL_METER_STATE, 5.5))).toBe(true);
    expect(isInTune(settle(INITIAL_METER_STATE, 5.5, 1000, narrow))).toBe(false);
    expect(isInTune(settle(INITIAL_METER_STATE, 2, 1000, narrow))).toBe(true);
    expect(isInTune(INITIAL_METER_STATE)).toBe(false);
  });
});

describe('pitch line', () => {
  const playing = (cents: number) => settle(INITIAL_METER_STATE, cents);

  it('appears at the reading instead of sliding in from center', () => {
    const first = stepMeter(INITIAL_METER_STATE, 30, FRAME_MS, DEFAULT_METER_SETTINGS);
    expect(first.lineCents).toBe(30);
  });

  it('glides to a new reading more slowly than the bars, then settles on it', () => {
    let state = playing(0);
    state = settle(state, 40, 100);
    expect(state.lineCents).toBeGreaterThan(10);
    expect(state.lineCents).toBeLessThan(state.displayedCents);

    state = settle(state, 40, 1000);
    expect(state.lineCents).toBeCloseTo(40, 1);
  });

  it('settles without overshooting the reading', () => {
    let state = playing(0);
    let highest = 0;
    for (let t = 0; t < 1500; t += FRAME_MS) {
      state = stepMeter(state, 40, FRAME_MS, DEFAULT_METER_SETTINGS);
      highest = Math.max(highest, state.lineCents);
    }
    expect(highest).toBeLessThanOrEqual(40);
  });

  it('stays stable through a long frame', () => {
    const state = stepMeter(playing(0), 40, 5000, DEFAULT_METER_SETTINGS);
    expect(state.lineCents).toBeGreaterThanOrEqual(0);
    expect(state.lineCents).toBeLessThanOrEqual(40);
  });

  it('sits under the center of a bar when the pitch is at the center of its range', () => {
    expect(pitchSlot(0, DEFAULT_METER_SETTINGS)).toBe(0);
    expect(pitchSlot(20, DEFAULT_METER_SETTINGS)).toBe(2);
    expect(pitchSlot(-30, DEFAULT_METER_SETTINGS)).toBe(-3);
  });

  it('moves continuously between bar centers', () => {
    expect(pitchSlot(15, DEFAULT_METER_SETTINGS)).toBe(1.5); // the edge between bars 1 and 2
    expect(pitchSlot(-3, DEFAULT_METER_SETTINGS)).toBeCloseTo(-0.3);
  });

  it('pins an off-scale reading to the outer edge of the end bar', () => {
    const settings = { ...DEFAULT_METER_SETTINGS, barsPerSide: 2 };
    expect(pitchSlot(48, settings)).toBe(2.5);
    expect(pitchSlot(-48, settings)).toBe(-2.5);
  });
});
