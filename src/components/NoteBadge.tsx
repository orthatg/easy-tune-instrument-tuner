import type { NoteReading } from '../notes';

export function NoteBadge({ reading, inTune }: { reading: NoteReading | null; inTune: boolean }) {
  const className = ['note-display', reading ? '' : 'idle', reading && inTune ? 'in-tune' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={className}>
      <span className="note">{reading?.name ?? '–'}</span>
      <span className="octave">{reading?.octave}</span>
    </div>
  );
}
