import './style.css';
import { startMicrophone, type AudioInput } from './audio';
import { detectPitch } from './pitchDetector';
import {
  analyzeFrequency,
  noteName,
  noteOctave,
  TRANSPOSITIONS,
  type NoteReading,
  type Transposition,
} from './notes';

const ANALYSIS_INTERVAL_MS = 50; // audio analysis cadence, decoupled from rendering
const HOLD_MS = 600; // keep last note on screen briefly after sound stops
const IN_TUNE_CENTS = 5;
const STORAGE_KEY = 'tuner.transposition';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const app = $('#app');
app.innerHTML = `
  <main class="tuner">
    <label class="selector">
      <span>Instrument key</span>
      <select id="transposition">
        ${TRANSPOSITIONS.map((t) => `<option value="${t.id}">${t.label}</option>`).join('')}
      </select>
    </label>

    <div class="note-display" id="note-display">
      <span class="note" id="note">–</span><span class="octave" id="octave"></span>
    </div>
    <div class="concert" id="concert">&nbsp;</div>

    <div class="meter">
      <div class="scale">
        <span>-50</span><span>-25</span><span>0</span><span>+25</span><span>+50</span>
      </div>
      <div class="track"><div class="center"></div><div class="needle" id="needle"></div></div>
    </div>

    <div class="readout">
      <div><span class="label">Cents</span><span id="cents">–</span></div>
      <div><span class="label">Detected</span><span id="hz">– Hz</span></div>
      <div><span class="label">Target</span><span id="target">– Hz</span></div>
    </div>

    <button id="start">Start tuner</button>
    <p class="status" id="status"></p>
  </main>
`;

const select = $<HTMLSelectElement>('#transposition');
const startBtn = $<HTMLButtonElement>('#start');
const statusEl = $('#status');
const noteEl = $('#note');
const octaveEl = $('#octave');
const concertEl = $('#concert');
const noteDisplay = $('#note-display');
const needle = $('#needle');
const centsEl = $('#cents');
const hzEl = $('#hz');
const targetEl = $('#target');

let transposition: Transposition =
  TRANSPOSITIONS.find((t) => t.id === localStorage.getItem(STORAGE_KEY)) ?? TRANSPOSITIONS[0];
select.value = transposition.id;

let input: AudioInput | null = null;
let analysisTimer: number | undefined;
let buffer: Float32Array<ArrayBuffer> | null = null;

// Shared state between the analysis loop and the render loop
let latestFrequency: number | null = null;
let lastHeardAt = 0;
let targetCents = 0;
let displayedCents = 0;

select.addEventListener('change', () => {
  transposition = TRANSPOSITIONS.find((t) => t.id === select.value) ?? TRANSPOSITIONS[0];
  localStorage.setItem(STORAGE_KEY, transposition.id);
  if (latestFrequency !== null) renderReading(analyzeFrequency(latestFrequency, transposition));
});

startBtn.addEventListener('click', async () => {
  if (input) {
    stop();
    return;
  }
  try {
    input = await startMicrophone();
    buffer = new Float32Array(input.analyser.fftSize);
    analysisTimer = window.setInterval(analyze, ANALYSIS_INTERVAL_MS);
    startBtn.textContent = 'Stop';
    statusEl.textContent = `Listening · ${input.context.sampleRate} Hz`;
  } catch (err) {
    statusEl.textContent = `Microphone unavailable: ${(err as Error).message}`;
  }
});

function stop() {
  window.clearInterval(analysisTimer);
  input?.stop();
  input = null;
  latestFrequency = null;
  startBtn.textContent = 'Start tuner';
  statusEl.textContent = '';
  clearReading();
}

function analyze() {
  if (!input || !buffer) return;
  input.analyser.getFloatTimeDomainData(buffer);
  const result = detectPitch(buffer, input.context.sampleRate);
  const now = performance.now();

  if (result && result.clarity > 0.85) {
    latestFrequency = result.frequency;
    lastHeardAt = now;
    renderReading(analyzeFrequency(result.frequency, transposition));
  } else if (latestFrequency !== null && now - lastHeardAt > HOLD_MS) {
    latestFrequency = null;
    clearReading();
  }
}

function renderReading(r: NoteReading) {
  noteEl.textContent = r.name;
  octaveEl.textContent = String(r.octave);
  concertEl.textContent =
    transposition.semitoneOffset === 0
      ? ' '
      : `Concert ${noteName(r.concertMidi)}${noteOctave(r.concertMidi)}`;
  const c = Math.round(r.cents);
  centsEl.textContent = `${c > 0 ? '+' : ''}${c}`;
  hzEl.textContent = `${r.frequency.toFixed(1)} Hz`;
  targetEl.textContent = `${r.targetFrequency.toFixed(1)} Hz`;
  targetCents = Math.max(-50, Math.min(50, r.cents));
  noteDisplay.classList.toggle('in-tune', Math.abs(r.cents) <= IN_TUNE_CENTS);
  noteDisplay.classList.remove('idle');
}

function clearReading() {
  noteEl.textContent = '–';
  octaveEl.textContent = '';
  concertEl.textContent = ' ';
  centsEl.textContent = '–';
  hzEl.textContent = '– Hz';
  targetEl.textContent = '– Hz';
  targetCents = 0;
  noteDisplay.classList.remove('in-tune');
  noteDisplay.classList.add('idle');
}

// Render loop: eases the needle toward the latest target independently of analysis rate
let lastFrame = performance.now();
function frame(now: number) {
  const dt = Math.min(100, now - lastFrame);
  lastFrame = now;
  const ease = 1 - Math.exp(-dt / 60); // ~60 ms time constant
  displayedCents += (targetCents - displayedCents) * ease;
  needle.style.left = `${50 + displayedCents}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
clearReading();
