import type { MeterSettings } from './meterSettings';

/**
 * The quantized bar meter: eases toward the latest cents reading on every
 * animation frame and snaps the eased value to a bar, with hysteresis so the
 * lit bar doesn't flicker at bucket edges.
 */
export interface MeterState {
  displayedCents: number;
  /** -barsPerSide..barsPerSide, 0 = center; null when there's no reading. */
  activeBar: number | null;
  /** The pitch line's position, on a slower spring than the bars so it glides between readings. */
  lineCents: number;
  /** The pitch line's speed in cents per millisecond. */
  lineVelocity: number;
}

export const INITIAL_METER_STATE: MeterState = {
  displayedCents: 0,
  activeBar: null,
  lineCents: 0,
  lineVelocity: 0,
};

/** In tune means the center bar is lit, so the note display and the meter always agree. */
export const isInTune = (state: Pick<MeterState, 'activeBar'>) => state.activeBar === 0;

const EASE_TIME_CONSTANT_MS = 60;
const MAX_CENTS = 50; // nearest-note readings never exceed ±50¢
/** Pitch line spring stiffness, per ms: covers about 90% of a jump in roughly 200 ms. */
const LINE_OMEGA = 0.02;

export function stepMeter(
  state: MeterState,
  targetCents: number | null,
  dtMs: number,
  settings: MeterSettings,
): MeterState {
  const target = targetCents === null ? 0 : Math.max(-MAX_CENTS, Math.min(MAX_CENTS, targetCents));
  const ease = 1 - Math.exp(-Math.min(100, dtMs) / EASE_TIME_CONSTANT_MS);
  const displayedCents = state.displayedCents + (target - state.displayedCents) * ease;
  const activeBar = targetCents === null ? null : quantize(displayedCents, state.activeBar ?? 0, settings);
  // The line appears where the pitch is instead of sliding in from wherever it was last hidden
  const line =
    state.activeBar === null
      ? { cents: target, velocity: 0 }
      : stepSpring(state.lineCents, state.lineVelocity, target, Math.min(100, dtMs));
  return { displayedCents, activeBar, lineCents: line.cents, lineVelocity: line.velocity };
}

/**
 * Exact step of a critically damped spring toward `target`: it keeps its speed
 * across readings so the line glides rather than lurching at each one, and it
 * settles without bouncing. Exact, so a long frame can't make it unstable.
 */
function stepSpring(position: number, velocity: number, target: number, dtMs: number) {
  const offset = position - target;
  const decay = Math.exp(-LINE_OMEGA * dtMs);
  const k = (velocity + LINE_OMEGA * offset) * dtMs;
  return {
    cents: target + (offset + k) * decay,
    velocity: (velocity - LINE_OMEGA * k) * decay,
  };
}

/** Map cents to a bar, sticking to the current bar until clearly past its edge. */
function quantize(cents: number, current: number, settings: MeterSettings): number {
  const { barsPerSide, centsPerBar, hysteresisCents } = settings;
  const clampBar = (bar: number) => Math.max(-barsPerSide, Math.min(barsPerSide, bar));
  const held = clampBar(current); // settings may have shrunk since the last frame
  if (Math.abs(cents - held * centsPerBar) <= centsPerBar / 2 + hysteresisCents) return held;
  return clampBar(Math.round(cents / centsPerBar));
}

export type BarTone = 'off' | 'trail' | 'lit';

/** Tone of each bar, flat edge to sharp edge; a faint trail runs from center to the lit bar. */
export function barTones(barsPerSide: number, requestedBar: number | null): BarTone[] {
  // The meter state can lag a settings change by a frame; draw an out-of-range bar on the edge
  const activeBar =
    requestedBar === null ? null : Math.max(-barsPerSide, Math.min(barsPerSide, requestedBar));
  const tones: BarTone[] = [];
  for (let pos = -barsPerSide; pos <= barsPerSide; pos++) {
    if (activeBar === null) tones.push('off');
    else if (pos === activeBar) tones.push('lit');
    else if (
      activeBar !== 0 &&
      Math.sign(pos) === Math.sign(activeBar) &&
      Math.abs(pos) < Math.abs(activeBar)
    )
      tones.push('trail');
    else tones.push('off');
  }
  return tones;
}

/** Bar heights as % of the meter: shortest at the edges, tallest in the center. */
export function barHeights(barsPerSide: number): number[] {
  const heights: number[] = [];
  for (let pos = -barsPerSide; pos <= barsPerSide; pos++) {
    heights.push(28 + (72 * (barsPerSide - Math.abs(pos))) / barsPerSide);
  }
  return heights;
}

/**
 * Continuous bar position of a cents reading for the pitch line: 0 is the center
 * of the center bar, ±1 the centers of its neighbours, and so on. Clamped to the
 * outer edges of the end bars so an off-scale reading pins to the edge.
 */
export function pitchSlot(
  cents: number,
  settings: Pick<MeterSettings, 'barsPerSide' | 'centsPerBar'>,
): number {
  const edge = settings.barsPerSide + 0.5;
  return Math.max(-edge, Math.min(edge, cents / settings.centsPerBar));
}
