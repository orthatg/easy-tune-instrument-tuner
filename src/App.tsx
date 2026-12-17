import { useMemo } from 'react';
import { analyzeFrequency } from './notes';
import { isInTune } from './barMeter';
import { barLayoutPref, meterSettingsPref, transpositionPref } from './prefs';
import type { TunerSession } from './tunerSession';
import type { TestTone } from './testTone';
import { useTuner } from './hooks/useTuner';
import { usePersistentState } from './hooks/usePersistentState';
import { useBarMeter } from './hooks/useBarMeter';
import { useTestTone } from './hooks/useTestTone';
import { useWakeLock } from './hooks/useWakeLock';
import { InstrumentSelect } from './components/InstrumentSelect';
import { NoteBadge } from './components/NoteBadge';
import { BarMeter } from './components/BarMeter';
import { ConcertPitch, Readout } from './components/Readout';
import { DebugPanel } from './components/DebugPanel';

interface Props {
  /** The microphone-backed session. */
  session: TunerSession;
  /** Debug tone that stands in for the mic while a test note is chosen. */
  testTone: TestTone;
}

export function App({ session, testTone }: Props) {
  const tone = useTestTone(testTone, session);
  const tuner = useTuner(tone.note === null ? session : testTone.session);
  const [transposition, setTransposition] = usePersistentState(transpositionPref);
  const [meterSettings, setMeterSettings] = usePersistentState(meterSettingsPref);
  const [barLayout, setBarLayout] = usePersistentState(barLayoutPref);

  const reading = useMemo(
    () => (tuner.frequency === null ? null : analyzeFrequency(tuner.frequency, transposition)),
    [tuner.frequency, transposition],
  );
  const { activeBar, lineCents } = useBarMeter(reading?.cents ?? null, meterSettings);
  const running = tuner.status === 'listening' || tuner.status === 'starting';
  useWakeLock(tuner.status === 'listening');

  function toggleRunning() {
    if (tone.note !== null) tone.setNote(null);
    else if (running) session.stop();
    else void session.start();
  }

  return (
    <main className="tuner">
      <InstrumentSelect value={transposition} onChange={setTransposition} />

      <div className="meter">
        <NoteBadge reading={reading} inTune={isInTune({ activeBar })} />
        <BarMeter settings={meterSettings} activeBar={activeBar} lineCents={lineCents} layout={barLayout} />
      </div>
      <ConcertPitch reading={reading} transposition={transposition} />

      <Readout reading={reading} />

      <button onClick={() => toggleRunning()}>{running ? 'Stop' : 'Start tuner'}</button>
      <p className="status">
        {tuner.status === 'listening' &&
          (tone.note === null ? `Listening · ${tuner.sampleRate} Hz` : 'Test tone · no mic')}
        {tuner.status === 'error' && `Microphone unavailable: ${tuner.error}`}
      </p>

      <DebugPanel
        settings={meterSettings}
        onChange={setMeterSettings}
        layout={barLayout}
        onLayoutChange={setBarLayout}
        tone={tone}
      />
    </main>
  );
}
