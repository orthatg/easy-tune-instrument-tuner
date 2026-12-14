import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { App } from './App';
import { openMicrophone } from './audio';
import { createTunerSession } from './tunerSession';

const session = createTunerSession(() => openMicrophone());

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App session={session} />
  </StrictMode>,
);
