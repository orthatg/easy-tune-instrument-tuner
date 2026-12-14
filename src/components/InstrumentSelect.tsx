import { TRANSPOSITIONS, type Transposition } from '../notes';

interface Props {
  value: Transposition;
  onChange: (t: Transposition) => void;
}

export function InstrumentSelect({ value, onChange }: Props) {
  return (
    <label className="selector">
      <span>Instrument key</span>
      <select
        value={value.id}
        onChange={(e) => onChange(TRANSPOSITIONS.find((t) => t.id === e.target.value) ?? TRANSPOSITIONS[0])}
      >
        {TRANSPOSITIONS.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}
