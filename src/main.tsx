import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LightboxProvider } from './components/ImageLightbox.tsx';
import { notifyNativeAppReady } from './engine/appUpdater.ts';
import { initAndroidSafeAreaInsets } from './engine/safeArea.ts';
import './index.css';
import './wayfinder.css';
import './lastLightTheme.css';

// Signal healthy boot immediately to Capacitor native OTA updater (10s rollback safety guard)
void notifyNativeAppReady();
initAndroidSafeAreaInsets();

if (typeof window !== 'undefined') {
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LightboxProvider>
      <App />
    </LightboxProvider>
  </ErrorBoundary>
);
