import { useMemo } from 'react';
import { analyzeFrequency } from './notes';
import { isInTune } from './barMeter';
import { meterSettingsPref, transpositionPref } from './prefs';
import type { TunerSession } from './tunerSession';
import { useTuner } from './hooks/useTuner';
import { usePersistentState } from './hooks/usePersistentState';
import { useBarMeter } from './hooks/useBarMeter';
import { InstrumentSelect } from './components/InstrumentSelect';
import { NoteBadge } from './components/NoteBadge';
import { BarMeter } from './components/BarMeter';
import { ConcertPitch, Readout } from './components/Readout';
import { DebugPanel } from './components/DebugPanel';

export function App({ session }: { session: TunerSession }) {
  const tuner = useTuner(session);
  const [transposition, setTransposition] = usePersistentState(transpositionPref);
  const [meterSettings, setMeterSettings] = usePersistentState(meterSettingsPref);

  const reading = useMemo(
    () => (tuner.frequency === null ? null : analyzeFrequency(tuner.frequency, transposition)),
    [tuner.frequency, transposition],
  );
  const activeBar = useBarMeter(reading?.cents ?? null, meterSettings);
  const running = tuner.status === 'listening' || tuner.status === 'starting';

  return (
    <main className="tuner">
      <InstrumentSelect value={transposition} onChange={setTransposition} />

      <div className="meter">
        <NoteBadge reading={reading} inTune={isInTune({ activeBar })} />
        <BarMeter barsPerSide={meterSettings.barsPerSide} activeBar={activeBar} />
        <div className="scale">
          <span>♭ flat</span>
          <span>sharp ♯</span>
        </div>
      </div>
      <ConcertPitch reading={reading} transposition={transposition} />

      <Readout reading={reading} />

      <button onClick={() => (running ? session.stop() : void session.start())}>
        {running ? 'Stop' : 'Start tuner'}
      </button>
      <p className="status">
        {tuner.status === 'listening' && `Listening · ${tuner.sampleRate} Hz`}
        {tuner.status === 'error' && `Microphone unavailable: ${tuner.error}`}
      </p>

      <DebugPanel settings={meterSettings} onChange={setMeterSettings} />
    </main>
  );
}
