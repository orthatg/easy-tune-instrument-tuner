# Easy Tune Instrument Tuner

## Tech Stack

- Vite + TypeScript + React (zero heavy audio libraries)
- Vitest for tests; React tests use jsdom and Testing Library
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

## Module Layout

Logic lives in framework-free modules; React components only render. Keep it that way.

- `src/tunerSession.ts`: mic lifecycle, analysis timer, clarity gate, note hold. Audio comes in through the `SampleSource` interface: `src/audio.ts` is the microphone adapter, and `src/sineSource.ts` is the synthetic adapter used by the debug test tone and the tests.
- `src/barMeter.ts`: the quantized bar meter (easing, hysteresis, lit/trail tones) and `isInTune`, the only definition of "in tune".
- Smoothing happens in three places, each fixing a different problem; don't merge them. `tunerSession` takes a running median of raw readings (`src/medianFilter.ts`) to drop outliers such as octave jumps. `barMeter` eases the bars quickly and adds hysteresis so the lit bar doesn't flicker at edges. The pitch line moves on its own slower, critically damped spring so it glides between readings.
- `src/persisted.ts` + `src/prefs.ts`: every `localStorage` preference goes through `persisted()`.
- `src/hooks/`: thin React hooks over those modules. Pass data as props from `App`; there is no shared context or store, so don't add one until the tree is deep enough to need it.
- Test modules through their interfaces; test the React layer by rendering `App` with a real session fed by `sineSource`.

## Commands

- `npm run dev`: Start local dev server
- `npm run build`: Type-check and build for production
- `npm test`: Run the Vitest suite
- `npm run typecheck`: Type-check only
- `npm run lint`: ESLint
