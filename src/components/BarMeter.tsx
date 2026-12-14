import type { CSSProperties } from 'react';
import { barHeights, barTones, pitchSlot } from '../barMeter';
import type { MeterSettings } from '../meterSettings';
import type { BarLayout } from '../prefs';

interface Props {
  settings: MeterSettings;
  activeBar: number | null;
  /** Eased cents reading; null hides the pitch line. */
  displayedCents: number | null;
  /** Vertical: upright bars flat→sharp left to right. Horizontal: flat bars flat→sharp bottom to top. */
  layout: BarLayout;
}

/**
 * The bars, with a pitch track alongside whose line sits level with a bar's center
 * at that bar's center pitch. Both layouts keep the same flat→sharp DOM order; CSS
 * turns the row into a stack.
 */
export function BarMeter({ settings, activeBar, displayedCents, layout }: Props) {
  const { barsPerSide } = settings;
  const tones = barTones(barsPerSide, activeBar);
  const lengths = barHeights(barsPerSide);
  const stackStyle = { '--bars': 2 * barsPerSide + 1 } as CSSProperties;
  return (
    <div className={`bar-meter ${layout}`}>
      <div className="bar-stack" style={stackStyle}>
        <div className="bars">
          {lengths.map((length, i) => {
            const side = i < barsPerSide ? 'flat' : i > barsPerSide ? 'sharp' : 'center';
            const tone = tones[i] === 'off' ? '' : tones[i];
            return (
              <div
                key={i}
                className={`bar ${side} ${tone}`}
                style={{ '--length': `${length}%` } as CSSProperties}
              />
            );
          })}
        </div>
        <div className="pitch-track">
          {lengths.map((_, i) => (
            <div key={i} className="pitch-tick" style={{ '--slot': i } as CSSProperties} />
          ))}
          {displayedCents !== null && (
            <div
              className="pitch-line"
              data-testid="pitch-line"
              style={{ '--slot': pitchSlot(displayedCents, settings) + barsPerSide } as CSSProperties}
            />
          )}
        </div>
      </div>
      <div className="scale">
        <span>♭ flat</span>
        <span>sharp ♯</span>
      </div>
    </div>
  );
}
