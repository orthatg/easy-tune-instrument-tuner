import { useEffect, useRef, useState } from 'react';
import { INITIAL_METER_STATE, stepMeter } from '../barMeter';
import type { MeterSettings } from '../meterSettings';

/**
 * Run the bar meter on requestAnimationFrame, separate from the analysis rate.
 * Easing happens outside React; the component only re-renders when the lit bar changes.
 */
export function useBarMeter(targetCents: number | null, settings: MeterSettings): number | null {
  const [activeBar, setActiveBar] = useState<number | null>(null);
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
      setActiveBar(state.activeBar);
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, []);

  return activeBar;
}
