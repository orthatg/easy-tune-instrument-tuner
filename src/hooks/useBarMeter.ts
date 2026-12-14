import { useEffect, useRef, useState } from 'react';
import { INITIAL_METER_STATE, stepMeter } from '../barMeter';
import type { MeterSettings } from '../meterSettings';

export interface BarMeterView {
  activeBar: number | null;
  /** Eased cents reading for the pitch line, to 0.1¢; null when there's no reading. */
  displayedCents: number | null;
}

const IDLE: BarMeterView = { activeBar: null, displayedCents: null };

/**
 * Run the bar meter on requestAnimationFrame, separate from the analysis rate.
 * Easing happens outside React; the component only re-renders when the lit bar
 * or the rounded pitch-line position changes.
 */
export function useBarMeter(targetCents: number | null, settings: MeterSettings): BarMeterView {
  const [view, setView] = useState<BarMeterView>(IDLE);
  const latest = useRef({ targetCents, settings });

  useEffect(() => {
    latest.current = { targetCents, settings };
  }, [targetCents, settings]);

  useEffect(() => {
    let state = INITIAL_METER_STATE;
    let last = performance.now();
    let frameId = 0;
    const frame = (now: number) => {
      state = stepMeter(state, latest.current.targetCents, now - last, latest.current.settings);
      last = now;
      const activeBar = state.activeBar;
      const displayedCents = activeBar === null ? null : Math.round(state.displayedCents * 10) / 10;
      setView((prev) =>
        prev.activeBar === activeBar && prev.displayedCents === displayedCents
          ? prev
          : { activeBar, displayedCents },
      );
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, []);

  return view;
}
