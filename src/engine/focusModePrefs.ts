export const FOCUS_MODE_STORAGE_KEY = 'galactic_chronicle_focus_mode_v1';

const listeners = new Set<() => void>();
let cachedValue: boolean | null = null;

function readStorage(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    const raw = window.localStorage.getItem(FOCUS_MODE_STORAGE_KEY);
    return raw === '1' || raw === 'true';
  } catch {
    return false;
  }
}

function writeStorage(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(FOCUS_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

export function getFocusMode(): boolean {
  if (cachedValue === null) {
    cachedValue = readStorage();
  }
  return cachedValue;
}

export function setFocusMode(enabled: boolean): boolean {
  const next = Boolean(enabled);
  cachedValue = next;
  writeStorage(next);
  emitChange();
  return next;
}

export function toggleFocusMode(): boolean {
  return setFocusMode(!getFocusMode());
}

export function subscribeFocusMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetFocusModePref(): void {
  cachedValue = false;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(FOCUS_MODE_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }
  emitChange();
}
