import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

// Clear stale Service Worker / Workbox caches when upgrading to finalized edition
const APP_CACHE_VERSION = '3.0.0-final';
try {
  if (typeof window !== 'undefined' && window.localStorage.getItem('gc_app_version') !== APP_CACHE_VERSION) {
    window.localStorage.setItem('gc_app_version', APP_CACHE_VERSION);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      }).catch(() => {});
    }
    if ('caches' in window) {
      caches.keys().then((keys) => {
        keys.forEach((k) => caches.delete(k));
      }).catch(() => {});
    }
  }
} catch {
  // Ignore storage/SW errors in restricted WebViews
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
