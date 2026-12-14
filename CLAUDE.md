# Musical Tuner App

## Tech Stack

- Vite + TypeScript (vanilla DOM or minimal UI, zero heavy audio libraries)
- Web Audio API (`AudioContext`, `AnalyserNode`, `getUserMedia`)
- Prefer single-purpose functions over huge blocks of business logic

## Architecture & Audio Rules

- Capture mono audio with `echoCancellation: false`, `noiseSuppression: false`, and `autoGainControl: false` for clean pitch detection.
- Implement time-domain pitch detection (autocorrelation or YIN) in a dedicated module (`src/pitchDetector.ts`) rather than FFT bin peak-picking, which lacks low-frequency resolution.
- Convert detected Hz to closest concert MIDI note (`69 + 12 * log2(freq / 440)`), target frequency, and cents offset (`1200 * log2(freq / targetFreq)`).
- **Instrument Transposition:** Support selectable instrument key offsets applied to the _displayed_ note name (`displayMidi = concertMidi + semitoneOffset`), keeping Hz and cents calculations in concert pitch:
  - `C (Concert)`: `0` semitones
  - `Bb (Trumpet, Clarinet, Tenor/Soprano Sax)`: `+2` semitones (concert Bb reads as C)
  - `Eb (Alto/Bari Sax)`: `+9` (or `-3`) semitones (concert Eb reads as C)
  - `F (French Horn)`: `+7` semitones (concert F reads as C)
- Smooth visual updates (`requestAnimationFrame`) separately from the audio analysis buffer.

## Commands

- `npm run dev`: Start local dev server
- `npm run build`: Type-check and build for production
