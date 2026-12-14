import './style.css';
import { openMicrophone } from './audio';
import { INITIAL_METER_STATE, barHeights, barTones, stepMeter } from './barMeter';
import { createTunerSession, type TunerSnapshot } from './tunerSession';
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

const session = createTunerSession(() => openMicrophone());

// Shared state between the session and the render loop
let targetCents: number | null = null;
let meterState = INITIAL_METER_STATE;

select.addEventListener('change', () => {
  transposition = TRANSPOSITIONS.find((t) => t.id === select.value) ?? TRANSPOSITIONS[0];
  localStorage.setItem(STORAGE_KEY, transposition.id);
  renderSnapshot(session.getSnapshot());
});

startBtn.addEventListener('click', () => {
  const { status } = session.getSnapshot();
  if (status === 'listening' || status === 'starting') session.stop();
  else void session.start();
});

session.subscribe(() => renderSnapshot(session.getSnapshot()));

function renderSnapshot(snap: TunerSnapshot) {
  startBtn.textContent = snap.status === 'idle' || snap.status === 'error' ? 'Start tuner' : 'Stop';
  statusEl.textContent =
    snap.status === 'listening'
      ? `Listening · ${snap.sampleRate} Hz`
      : snap.status === 'error'
        ? `Microphone unavailable: ${snap.error}`
        : '';
  if (snap.frequency === null) clearReading();
  else renderReading(analyzeFrequency(snap.frequency, transposition));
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
  targetCents = r.cents;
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
  targetCents = null;
  noteDisplay.classList.remove('in-tune');
  noteDisplay.classList.add('idle');
}

function buildBars() {
  const n = meter.barsPerSide;
  barsEl.innerHTML = barHeights(n)
    .map((h, i) => {
      const side = i < n ? 'flat' : i > n ? 'sharp' : 'center';
      return `<div class="bar ${side}" style="height:${h}%"></div>`;
    })
    .join('');
  bars = Array.from(barsEl.querySelectorAll<HTMLElement>('.bar'));
}

function renderBars(activeBar: number | null) {
  barTones(meter.barsPerSide, activeBar).forEach((tone, i) => {
    bars[i].classList.toggle('lit', tone === 'lit');
    bars[i].classList.toggle('trail', tone === 'trail');
  });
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

// Render loop: eases the meter toward the latest reading independently of analysis rate
let lastFrame = performance.now();
function frame(now: number) {
  meterState = stepMeter(meterState, targetCents, now - lastFrame, meter);
  lastFrame = now;
  renderBars(meterState.activeBar);
  requestAnimationFrame(frame);
}
buildBars();
syncDebugPanel();
requestAnimationFrame(frame);
clearReading();
