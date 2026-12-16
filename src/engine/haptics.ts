import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const HAPTICS_STORAGE_KEY = 'galactic_chronicle_haptics';

export type DatapadHapticKind =
  | 'tap'
  | 'nav'
  | 'confirm'
  | 'age'
  | 'promote'
  | 'victory'
  | 'hit'
  | 'alert'
  | 'heavy';

type HapticsListener = (enabled: boolean) => void;

function readInitialHaptics(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const stored = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
      if (stored === '0') return false;
      if (stored === '1') return true;
    }
  } catch {
    // Ignore storage errors in restricted frames/tests
  }
  return true;
}

let hapticsEnabled = readInitialHaptics();
let lastHapticAtMs = 0;
const hapticsListeners = new Set<HapticsListener>();

function nowTimestamp(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

export function setHapticsEnabled(next: boolean): void {
  hapticsEnabled = next;
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(HAPTICS_STORAGE_KEY, next ? '1' : '0');
    }
  } catch {
    // Ignore storage access errors
  }
  for (const listener of hapticsListeners) {
    try {
      listener(next);
    } catch {
      // Ignore subscriber errors
    }
  }
  if (next) {
    triggerDatapadHaptic('confirm', { force: true });
  }
}

export function subscribeHaptics(listener: HapticsListener): () => void {
  hapticsListeners.add(listener);
  return () => {
    hapticsListeners.delete(listener);
  };
}

export function getLastHapticTimestamp(): number {
  return lastHapticAtMs;
}

export function resetHapticsForTests(enabled = true): void {
  hapticsEnabled = enabled;
  lastHapticAtMs = 0;
}

const VIBRATE_PATTERNS: Record<DatapadHapticKind, number | number[]> = {
  tap: 8,
  nav: 6,
  confirm: 12,
  age: 16,
  promote: [14, 42, 22],
  victory: [16, 36, 18, 36, 28],
  hit: [22, 26, 30],
  alert: [26, 48, 26],
  heavy: 36,
};

function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Fires native Capacitor Haptics on Android/iOS APK builds or falls back cleanly
 * to navigator.vibrate() on Android Chrome/PWA. Safe no-op in SSR/tests/desktop.
 */
export function triggerDatapadHaptic(
  kind: DatapadHapticKind,
  options?: { force?: boolean }
): boolean {
  if (!hapticsEnabled && !options?.force) return false;
  const now = nowTimestamp();
  if (!options?.force && now - lastHapticAtMs < 28) {
    return false;
  }
  lastHapticAtMs = now;

  if (isNativePlatform()) {
    try {
      switch (kind) {
        case 'nav':
          void Haptics.selectionChanged().catch(() => {});
          return true;
        case 'tap':
          void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
          return true;
        case 'confirm':
        case 'age':
          void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
          return true;
        case 'hit':
        case 'heavy':
          void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
          return true;
        case 'promote':
        case 'victory':
          void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
          return true;
        case 'alert':
          void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
          return true;
      }
    } catch {
      // Fall through to navigator.vibrate
    }
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return Boolean(navigator.vibrate(VIBRATE_PATTERNS[kind] ?? 10));
    }
  } catch {
    // Ignore vibration restrictions
  }
  return false;
}
