import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LightboxProvider } from './components/ImageLightbox.tsx';
import { notifyNativeAppReady } from './engine/appUpdater.ts';
import { initAndroidSafeAreaInsets } from './engine/safeArea.ts';
import './index.css';
import './styles/legacyPanels.css';
import './wayfinder.css';
import './starlight.css';
// Shared faction/job tokens must load before the shell and later responsive overrides.
import './styles/flightDeck.css';
import './styles/starbound.css';
import './styles/starlanes.css';
import './styles/holocommand.css';
import './styles/foldableNavigation.css';
import './styles/visualPolish.css';

// Signal healthy boot immediately to Capacitor native OTA updater (10s rollback safety guard)
void notifyNativeAppReady();
initAndroidSafeAreaInsets();

if (typeof window !== 'undefined') {
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);
  const rootStyle = document.documentElement.style;
  for (const name of ['storm', 'mos-eisley', 'theed', 'hangar', 'coruscant', 'bacta', 'sunrise'] as const) {
    try {
      const resolved = new URL(`./art/${name}.webp`, document.baseURI).href;
      rootStyle.setProperty(`--art-${name}`, `url("${resolved}")`);
    } catch {
      rootStyle.setProperty(`--art-${name}`, `url("./art/${name}.webp")`);
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LightboxProvider>
      <App />
    </LightboxProvider>
  </ErrorBoundary>
);
