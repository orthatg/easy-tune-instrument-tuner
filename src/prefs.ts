import { persisted } from './persisted';
import { parseMeterSettings } from './meterSettings';
import { TRANSPOSITIONS, type Transposition } from './notes';

export const transpositionPref = persisted<Transposition>(
  'tuner.transposition',
  (raw) => TRANSPOSITIONS.find((t) => t.id === raw) ?? TRANSPOSITIONS[0],
  (t) => t.id,
);

export const meterSettingsPref = persisted('tuner.meterSettings', parseMeterSettings);

/** Which way the meter's bars run: upright in a row, or lying flat in a stack. */
export type BarLayout = 'vertical' | 'horizontal';
export const BAR_LAYOUTS: readonly BarLayout[] = ['vertical', 'horizontal'];

export const barLayoutPref = persisted<BarLayout>(
  'tuner.barLayout',
  (raw) => BAR_LAYOUTS.find((l) => l === raw) ?? 'vertical',
);
