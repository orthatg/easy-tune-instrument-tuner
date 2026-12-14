import { DEFAULT_METER_SETTINGS, METER_SETTING_SPECS, type MeterSettings } from '../meterSettings';
import { noteName, noteOctave } from '../notes';
import { TEST_TONE_NOTES } from '../testTone';
import { BAR_LAYOUTS, type BarLayout } from '../prefs';

interface ToneControls {
  note: number | null;
  offset: number;
  jitter: number;
  setNote: (note: number | null) => void;
  setOffset: (cents: number) => void;
  setJitter: (cents: number) => void;
}

interface Props {
  settings: MeterSettings;
  onChange: (settings: MeterSettings) => void;
  layout: BarLayout;
  onLayoutChange: (layout: BarLayout) => void;
  tone: ToneControls;
}

export function DebugPanel({ settings, onChange, layout, onLayoutChange, tone }: Props) {
  // Hysteresis widens the lit bar, so in tune holds out to centsPerBar/2 + hysteresis once centered.
  // The outermost bar lights for anything beyond its inner edge (readings are clamped to ±50¢)
  const edgeStart = (settings.barsPerSide - 0.5) * settings.centsPerBar;
  return (
    <details className="debug">
      <summary>Debug</summary>
      <div className="debug-body">
        <TestToneControls tone={tone} />
        <div className="debug-row">
          <span>Bar layout</span>
          <div className="choice-buttons">
            {BAR_LAYOUTS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={layout === option}
                onClick={() => onLayoutChange(option)}
              >
                {option === 'vertical' ? 'Vertical' : 'Horizontal'}
              </button>
            ))}
          </div>
        </div>
        {METER_SETTING_SPECS.map((spec) => (
          <label key={spec.key} className="debug-row">
            <span>{spec.label}</span>
            <input
              type="range"
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={settings[spec.key]}
              onChange={(e) => onChange({ ...settings, [spec.key]: Number(e.target.value) })}
            />
            <output>
              {settings[spec.key]}
              {spec.unit}
            </output>
          </label>
        ))}
        <div className="debug-footer">
          <span>
            Center ±{settings.centsPerBar / 2}¢ (±{settings.centsPerBar / 2 + settings.hysteresisCents}¢ held)
            · edge bar ≥ ±{edgeStart}¢{edgeStart > 50 && ' (unreachable)'}
          </span>
          <button type="button" onClick={() => onChange({ ...DEFAULT_METER_SETTINGS })}>
            Reset
          </button>
        </div>
      </div>
    </details>
  );
}

/** Spoof a sine wave in place of the mic to exercise the meter's range and hysteresis. */
function TestToneControls({ tone }: { tone: ToneControls }) {
  const sign = tone.offset > 0 ? '+' : '';
  return (
    <div className="test-tone">
      <span className="debug-heading">Test tone (concert pitch)</span>
      <div className="tone-notes">
        {[null, ...TEST_TONE_NOTES].map((midi) => (
          <button
            key={midi ?? 'off'}
            type="button"
            aria-pressed={tone.note === midi}
            onClick={() => tone.setNote(midi)}
          >
            {midi === null ? 'Off' : `${noteName(midi)}${noteOctave(midi)}`}
          </button>
        ))}
      </div>
      <div className="debug-row">
        <span>Offset</span>
        <input
          type="range"
          aria-label="Offset"
          min={-50}
          max={50}
          step={1}
          value={tone.offset}
          disabled={tone.note === null}
          onChange={(e) => tone.setOffset(Number(e.target.value))}
          onDoubleClick={() => tone.setOffset(0)}
        />
        <output>
          {sign}
          {tone.offset}¢
        </output>
      </div>
      <div className="debug-row">
        <span>Jitter</span>
        <input
          type="range"
          aria-label="Jitter"
          min={0}
          max={20}
          step={1}
          value={tone.jitter}
          onChange={(e) => tone.setJitter(Number(e.target.value))}
        />
        <output>±{tone.jitter}¢</output>
      </div>
    </div>
  );
}
