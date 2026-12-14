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
import {
  DEFAULT_METER_SETTINGS,
  METER_SETTING_SPECS,
  loadMeterSettings,
  saveMeterSettings,
  type MeterSettings,
  type SettingSpec,
} from './meterSettings';

const ANALYSIS_INTERVAL_MS = 50; // audio analysis cadence, decoupled from rendering
const HOLD_MS = 600; // keep last note on screen briefly after sound stops
const IN_TUNE_CENTS = 5;
const STORAGE_KEY = 'tuner.transposition';

const meter: MeterSettings = loadMeterSettings();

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

    <div class="meter">
      <div class="note-display idle" id="note-display">
        <span class="note" id="note">–</span><span class="octave" id="octave"></span>
      </div>
      <div class="bars" id="bars"></div>
      <div class="scale"><span>♭ flat</span><span>sharp ♯</span></div>
    </div>
    <div class="concert" id="concert">&nbsp;</div>

    <div class="readout">
      <div><span class="label">Cents</span><span id="cents">–</span></div>
      <div><span class="label">Detected</span><span id="hz">– Hz</span></div>
      <div><span class="label">Target</span><span id="target">– Hz</span></div>
    </div>

    <button id="start">Start tuner</button>
    <p class="status" id="status"></p>

    <details class="debug">
      <summary>Debug</summary>
      <div class="debug-body">
        ${METER_SETTING_SPECS.map(settingRowMarkup).join('')}
        <div class="debug-footer">
          <span id="meter-range"></span>
          <button type="button" id="debug-reset">Reset</button>
        </div>
      </div>
    </details>
  </main>
`;

const select = $<HTMLSelectElement>('#transposition');
const startBtn = $<HTMLButtonElement>('#start');
const statusEl = $('#status');
const noteEl = $('#note');
const octaveEl = $('#octave');
const concertEl = $('#concert');
const noteDisplay = $('#note-display');
const barsEl = $('#bars');
const meterRangeEl = $('#meter-range');
let bars: HTMLElement[] = [];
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
let hasReading = false;
let activeBar = 0; // -barsPerSide..barsPerSide, 0 = center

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
  hasReading = true;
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
  hasReading = false;
}

function barMarkup(barsPerSide: number): string {
  const parts: string[] = [];
  for (let i = -barsPerSide; i <= barsPerSide; i++) {
    // Shortest at the edges, tallest in the center
    const height = 28 + (72 * (barsPerSide - Math.abs(i))) / barsPerSide;
    const side = i < 0 ? 'flat' : i > 0 ? 'sharp' : 'center';
    parts.push(`<div class="bar ${side}" style="height:${height}%"></div>`);
  }
  return parts.join('');
}

/** Map cents to a bar index, sticking to the current bar until clearly past its edge. */
function quantizeCents(cents: number, current: number): number {
  const { barsPerSide, centsPerBar, hysteresisCents } = meter;
  const center = current * centsPerBar;
  if (Math.abs(cents - center) <= centsPerBar / 2 + hysteresisCents) return current;
  const idx = Math.round(cents / centsPerBar);
  return Math.max(-barsPerSide, Math.min(barsPerSide, idx));
}

function renderBars(index: number, active: boolean) {
  bars.forEach((bar, i) => {
    const pos = i - meter.barsPerSide;
    const lit = active && pos === index;
    // Faint trail from center out to the active bar shows direction at a glance
    const trail =
      active && index !== 0 && Math.sign(pos) === Math.sign(index) && Math.abs(pos) < Math.abs(index);
    bar.classList.toggle('lit', lit);
    bar.classList.toggle('trail', trail);
  });
}

function buildBars() {
  barsEl.innerHTML = barMarkup(meter.barsPerSide);
  bars = Array.from(barsEl.querySelectorAll<HTMLElement>('.bar'));
  activeBar = 0;
}

// --- Debug panel ---

function settingRowMarkup(spec: SettingSpec): string {
  return `
    <label class="debug-row">
      <span>${spec.label}</span>
      <input type="range" data-key="${spec.key}" min="${spec.min}" max="${spec.max}" step="${spec.step}" />
      <output data-for="${spec.key}"></output>
    </label>`;
}

function syncDebugPanel() {
  for (const spec of METER_SETTING_SPECS) {
    const input = $<HTMLInputElement>(`.debug input[data-key="${spec.key}"]`);
    const out = $(`.debug output[data-for="${spec.key}"]`);
    input.value = String(meter[spec.key]);
    out.textContent = `${meter[spec.key]}${spec.unit}`;
  }
  // The outermost bar lights for anything beyond its inner edge (readings are clamped to ±50¢)
  const edgeStart = (meter.barsPerSide - 0.5) * meter.centsPerBar;
  meterRangeEl.textContent =
    `Center ±${meter.centsPerBar / 2}¢ · edge bar ≥ ±${edgeStart}¢` +
    (edgeStart > 50 ? ' (unreachable)' : '');
}

function applyMeterSettings(next: MeterSettings) {
  const rebuild = next.barsPerSide !== meter.barsPerSide;
  Object.assign(meter, next);
  saveMeterSettings(meter);
  if (rebuild) buildBars();
  syncDebugPanel();
}

document.querySelectorAll<HTMLInputElement>('.debug input[type="range"]').forEach((input) => {
  input.addEventListener('input', () => {
    const key = input.dataset.key as keyof MeterSettings;
    applyMeterSettings({ ...meter, [key]: Number(input.value) });
  });
});
$('#debug-reset').addEventListener('click', () => applyMeterSettings({ ...DEFAULT_METER_SETTINGS }));

// Render loop: eases the cents value toward the latest target independently of analysis rate
let lastFrame = performance.now();
function frame(now: number) {
  const dt = Math.min(100, now - lastFrame);
  lastFrame = now;
  const ease = 1 - Math.exp(-dt / 60); // ~60 ms time constant
  displayedCents += (targetCents - displayedCents) * ease;
  activeBar = hasReading ? quantizeCents(displayedCents, activeBar) : 0;
  renderBars(activeBar, hasReading);
  requestAnimationFrame(frame);
}
buildBars();
syncDebugPanel();
requestAnimationFrame(frame);
clearReading();
