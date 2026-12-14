/** Tunable parameters for the quantized bar meter, persisted for the debug panel. */
export interface MeterSettings {
  barsPerSide: number;
  /** Width of each bar's bucket; the center bar covers ±half of this. */
  centsPerBar: number;
  /** Extra margin past a bar's edge before the lit bar moves. */
  hysteresisCents: number;
}

export interface SettingSpec {
  key: keyof MeterSettings;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export const DEFAULT_METER_SETTINGS: Readonly<MeterSettings> = {
  barsPerSide: 5,
  centsPerBar: 10,
  hysteresisCents: 2,
};

export const METER_SETTING_SPECS: readonly SettingSpec[] = [
  { key: 'barsPerSide', label: 'Bars per side', min: 1, max: 10, step: 1, unit: '' },
  { key: 'centsPerBar', label: 'Cents per bar', min: 2, max: 25, step: 1, unit: '¢' },
  { key: 'hysteresisCents', label: 'Hysteresis', min: 0, max: 10, step: 0.5, unit: '¢' },
];

/** Coerce stored data into valid settings, clamping to each slider's range. */
export function parseMeterSettings(raw: unknown): MeterSettings {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<
    Record<keyof MeterSettings, unknown>
  >;
  const settings = { ...DEFAULT_METER_SETTINGS };
  for (const spec of METER_SETTING_SPECS) {
    const v = stored[spec.key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      settings[spec.key] = Math.min(spec.max, Math.max(spec.min, v));
    }
  }
  return settings;
}
