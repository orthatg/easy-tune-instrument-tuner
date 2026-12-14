import { persisted } from './persisted';
import { parseMeterSettings } from './meterSettings';
import { TRANSPOSITIONS, type Transposition } from './notes';

export const transpositionPref = persisted<Transposition>(
  'tuner.transposition',
  (raw) => TRANSPOSITIONS.find((t) => t.id === raw) ?? TRANSPOSITIONS[0],
  (t) => t.id,
);

export const meterSettingsPref = persisted('tuner.meterSettings', parseMeterSettings);
