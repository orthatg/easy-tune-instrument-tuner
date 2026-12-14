import { DEFAULT_METER_SETTINGS, METER_SETTING_SPECS, type MeterSettings } from '../meterSettings';

interface Props {
  settings: MeterSettings;
  onChange: (settings: MeterSettings) => void;
}

export function DebugPanel({ settings, onChange }: Props) {
  // Hysteresis widens the lit bar, so in tune holds out to centsPerBar/2 + hysteresis once centered.
  // The outermost bar lights for anything beyond its inner edge (readings are clamped to ±50¢)
  const edgeStart = (settings.barsPerSide - 0.5) * settings.centsPerBar;
  return (
    <details className="debug">
      <summary>Debug</summary>
      <div className="debug-body">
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
