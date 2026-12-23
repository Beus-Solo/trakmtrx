import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initGlass } from './lib/glass';
import { initTheme } from './lib/theme';

initTheme();
initGlass();

// Pause looping animations while the app is away and for a moment after it returns (see index.css).
let resumeTimer: number | undefined;
document.addEventListener('visibilitychange', () => {
  window.clearTimeout(resumeTimer);
  if (document.hidden) {
    document.documentElement.classList.add('app-paused');
  } else {
    resumeTimer = window.setTimeout(() => document.documentElement.classList.remove('app-paused'), 500);
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
