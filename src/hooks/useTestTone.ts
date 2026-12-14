import { useEffect, useState } from 'react';
import { testToneFrequency, type TestTone } from '../testTone';
import type { TunerSession } from '../tunerSession';

const DEFAULT_JITTER_CENTS = 5; // roughly a steady player holding a note

/**
 * Debug test tone state. Picking a note stops the mic session and plays the note,
 * offset by `offset` cents and wandering by `jitter` cents; picking null stops the tone.
 */
export function useTestTone(tone: TestTone, mic: TunerSession) {
  const [note, setNoteState] = useState<number | null>(null);
  const [offset, setOffsetState] = useState(0);
  const [jitter, setJitterState] = useState(DEFAULT_JITTER_CENTS);

  useEffect(() => () => tone.stop(), [tone]);

  function apply(nextNote: number | null, nextOffset: number) {
    if (nextNote === null) {
      tone.stop();
      return;
    }
    if (mic.getSnapshot().status !== 'idle') mic.stop();
    tone.setJitter(jitter);
    void tone.play(testToneFrequency(nextNote, nextOffset));
  }

  return {
    note,
    offset,
    jitter,
    setNote(nextNote: number | null) {
      setNoteState(nextNote);
      apply(nextNote, offset);
    },
    setOffset(nextOffset: number) {
      setOffsetState(nextOffset);
      if (note !== null) apply(note, nextOffset);
    },
    setJitter(cents: number) {
      setJitterState(cents);
      tone.setJitter(cents);
    },
  };
}
