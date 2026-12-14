import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { App } from './App';
import { openMicrophone } from './audio';
import { createTunerSession } from './tunerSession';
import { createTestTone } from './testTone';

const session = createTunerSession(() => openMicrophone());
const testTone = createTestTone();

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App session={session} testTone={testTone} />
  </StrictMode>,
);
