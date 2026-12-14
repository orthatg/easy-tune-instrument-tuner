import { noteName, noteOctave, type NoteReading, type Transposition } from '../notes';

export function Readout({ reading }: { reading: NoteReading | null }) {
  const cents = reading ? Math.round(reading.cents) : null;
  return (
    <div className="readout">
      <div>
        <span className="label">Cents</span>
        <span>{cents === null ? '–' : `${cents > 0 ? '+' : ''}${cents}`}</span>
      </div>
      <div>
        <span className="label">Detected</span>
        <span>{reading ? reading.frequency.toFixed(1) : '–'} Hz</span>
      </div>
      <div>
        <span className="label">Target</span>
        <span>{reading ? reading.targetFrequency.toFixed(1) : '–'} Hz</span>
      </div>
    </div>
  );
}

/** For transposing instruments, the sounding (concert) note under the written one. */
export function ConcertPitch({
  reading,
  transposition,
}: {
  reading: NoteReading | null;
  transposition: Transposition;
}) {
  const label =
    reading && transposition.semitoneOffset !== 0
      ? `Concert ${noteName(reading.concertMidi)}${noteOctave(reading.concertMidi)}`
      : ' ';
  return <div className="concert">{label}</div>;
}
