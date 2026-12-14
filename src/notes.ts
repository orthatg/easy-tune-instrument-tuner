export const A4 = 440;

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

export interface Transposition {
  id: string;
  label: string;
  /** Semitones added to concert MIDI to get the written (displayed) note. */
  semitoneOffset: number;
}

export const TRANSPOSITIONS: readonly Transposition[] = [
  { id: 'C', label: 'C (Concert)', semitoneOffset: 0 },
  { id: 'Bb', label: 'B♭ (Trumpet, Clarinet, Tenor/Soprano Sax)', semitoneOffset: 2 },
  { id: 'Eb', label: 'E♭ (Alto/Bari Sax)', semitoneOffset: 9 },
  { id: 'F', label: 'F (French Horn)', semitoneOffset: 7 },
];

export interface NoteReading {
  frequency: number;
  concertMidi: number;
  targetFrequency: number; // concert pitch
  cents: number; // relative to concert target
  displayMidi: number;
  name: string; // written note name, e.g. "B♭"
  octave: number; // written octave, C4 = middle C
}

export const midiToFrequency = (midi: number, a4 = A4) => a4 * 2 ** ((midi - 69) / 12);

export const noteName = (midi: number) => NOTE_NAMES[((midi % 12) + 12) % 12];
export const noteOctave = (midi: number) => Math.floor(midi / 12) - 1;

export function analyzeFrequency(frequency: number, transposition: Transposition, a4 = A4): NoteReading {
  const concertMidi = Math.round(69 + 12 * Math.log2(frequency / a4));
  const targetFrequency = midiToFrequency(concertMidi, a4);
  const cents = 1200 * Math.log2(frequency / targetFrequency);
  const displayMidi = concertMidi + transposition.semitoneOffset;
  return {
    frequency,
    concertMidi,
    targetFrequency,
    cents,
    displayMidi,
    name: noteName(displayMidi),
    octave: noteOctave(displayMidi),
  };
}
