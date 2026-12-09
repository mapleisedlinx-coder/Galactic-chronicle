import { Capacitor } from '@capacitor/core';

interface StatusBarPluginLike {
  setOverlaysWebView?: (options: { overlay: boolean }) => Promise<void> | void;
  setStyle?: (options: { style: 'DARK' | 'LIGHT' | 'DEFAULT' }) => Promise<void> | void;
  setBackgroundColor?: (options: { color: string }) => Promise<void> | void;
}

interface CapacitorWindowLike {
  Capacitor?: {
    Plugins?: {
      StatusBar?: StatusBarPluginLike;
    };
  };
}

export interface SafeAreaProbeInput {
  isNativeAndroid: boolean;
  isAndroidStandalonePwa: boolean;
  measuredEnvTop: number;
  measuredEnvBottom: number;
  screenHeightCss: number;
  innerHeight: number;
  isLandscape: boolean;
}

export interface SafeAreaFallbacks {
  topPx: number;
  bottomPx: number;
}

/**
 * Computes non-doubling fallback insets for Android 15+ edge-to-edge WebViews
 * where Chromium reports env(safe-area-inset-top) === 0px even though the
 * WebView draws behind the system status bar.
 */
export function computeNativeInsetFallbacks(input: SafeAreaProbeInput): SafeAreaFallbacks {
  const {
    isNativeAndroid,
    isAndroidStandalonePwa,
    measuredEnvTop,
    measuredEnvBottom,
    screenHeightCss,
    innerHeight,
    isLandscape,
  } = input;

  if (!isNativeAndroid && !isAndroidStandalonePwa) {
    return { topPx: 0, bottomPx: 0 };
  }

  // Height difference between full screen and viewport:
  // - ~0px when edge-to-edge covers both status bar & gesture bar
  // - ~40-48px when only 3-button nav is excluded (top status bar still overlapped)
  // - >= 60px when native margins already inset BOTH top status bar and bottom nav bar
  const verticalDelta =
    screenHeightCss > 0 && innerHeight > 0 ? Math.max(0, screenHeightCss - innerHeight) : 0;
  const nativeMarginsAlreadyApplied = verticalDelta >= 60;

  let topPx = 0;
  if (measuredEnvTop < 16 && !nativeMarginsAlreadyApplied) {
    // Standard Android status bar / punch-hole clearance (portrait ~36px, landscape ~24px)
    topPx = isLandscape ? 24 : 36;
  }

  let bottomPx = 0;
  if (isNativeAndroid && measuredEnvBottom < 8 && verticalDelta < 20) {
    // Gesture navigation pill clearance when fully edge-to-edge
    bottomPx = 14;
  }

  return { topPx, bottomPx };
}

function measureEnvInset(edge: 'top' | 'bottom'): number {
  if (typeof document === 'undefined' || !document.body) return 0;
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.top = '0';
  probe.style.left = '0';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.height = `env(safe-area-inset-${edge}, 0px)`;
  document.body.appendChild(probe);
  const measured = Math.round(probe.getBoundingClientRect().height || 0);
  probe.remove();
  return measured;
}

function estimateScreenCssHeight(): number {
  if (typeof window === 'undefined' || !window.screen) return 0;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const rawH = window.screen.height || 0;
  const innerH = window.innerHeight || 0;
  if (rawH <= 0 || innerH <= 0) return 0;
  // Some Android WebViews report screen.height in CSS px, others in physical px
  const rawDiff = Math.abs(rawH - innerH);
  const scaledH = rawH / dpr;
  const scaledDiff = Math.abs(scaledH - innerH);
  return scaledDiff < rawDiff ? scaledH : rawH;
}

function isAndroidStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const isAndroid = /Android/i.test(navigator.userAgent || '');
  if (!isAndroid) return false;
  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches);
  return standaloneMedia;
}

function applySafeAreaMeasurements(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const isNativeAndroid =
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  const isAndroidStandalonePwa = !isNativeAndroid && isAndroidStandaloneDisplay();

  const measuredEnvTop = measureEnvInset('top');
  const measuredEnvBottom = measureEnvInset('bottom');
  const screenHeightCss = estimateScreenCssHeight();
  const isLandscape = window.innerWidth > window.innerHeight;

  const { topPx, bottomPx } = computeNativeInsetFallbacks({
    isNativeAndroid,
    isAndroidStandalonePwa,
    measuredEnvTop,
    measuredEnvBottom,
    screenHeightCss,
    innerHeight: window.innerHeight,
    isLandscape,
  });

  const root = document.documentElement;
  root.style.setProperty('--native-status-bar-fallback', `${topPx}px`);
  root.style.setProperty('--native-nav-bar-fallback', `${bottomPx}px`);
  if (isNativeAndroid) {
    root.dataset.platform = 'android-native';
  }
}

export function initAndroidSafeAreaInsets(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const isNativeAndroid =
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

  if (isNativeAndroid) {
    const statusBar = (window as unknown as CapacitorWindowLike).Capacitor?.Plugins?.StatusBar;
    if (statusBar) {
      try {
        void statusBar.setOverlaysWebView?.({ overlay: false });
        void statusBar.setStyle?.({ style: 'DARK' });
        void statusBar.setBackgroundColor?.({ color: '#0B0E12' });
      } catch {
        // Ignore if native StatusBar plugin is unavailable in an older shell
      }
    }
  }

  const runMeasure = () => {
    applySafeAreaMeasurements();
  };

  if (document.body) {
    runMeasure();
  } else {
    window.addEventListener('DOMContentLoaded', runMeasure, { once: true });
  }

  // Re-measure after Android WebView settles layout / StatusBar changes
  window.setTimeout(runMeasure, 180);
  window.setTimeout(runMeasure, 650);
  window.addEventListener('resize', runMeasure, { passive: true });
  window.addEventListener('orientationchange', () => {
    window.setTimeout(runMeasure, 200);
  });
}
