const REDUCE_MOTION_STORAGE_KEY = 'galactic_chronicle_reduce_motion';

export type ReduceMotionPreference = 'auto' | 'on' | 'off';
type MotionListener = (effectiveReduced: boolean) => void;

const motionListeners = new Set<MotionListener>();

export function readStoredReduceMotionPreference(): ReduceMotionPreference {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const raw = window.localStorage.getItem(REDUCE_MOTION_STORAGE_KEY);
      if (raw === '1' || raw === 'on') return 'on';
      if (raw === '0' || raw === 'off') return 'off';
    }
  } catch {
    // Ignore storage errors in restricted environments/tests
  }
  return 'auto';
}

export function getOsPrefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export function computeEffectiveReduceMotion(
  preference: ReduceMotionPreference = readStoredReduceMotionPreference(),
  osReduced: boolean = getOsPrefersReducedMotion()
): boolean {
  if (preference === 'on') return true;
  if (preference === 'off') return false;
  return osReduced;
}

let currentPreference: ReduceMotionPreference = readStoredReduceMotionPreference();

export function isReduceMotionEnabled(): boolean {
  return computeEffectiveReduceMotion(currentPreference, getOsPrefersReducedMotion());
}

export function syncDocumentReduceMotion(): boolean {
  const effective = isReduceMotionEnabled();
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.reduceMotion = effective ? 'true' : 'false';
  }
  return effective;
}

export function setReduceMotionEnabled(next: boolean): boolean {
  currentPreference = next ? 'on' : 'off';
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(REDUCE_MOTION_STORAGE_KEY, next ? '1' : '0');
    }
  } catch {
    // Ignore storage access errors
  }
  return refreshReduceMotion();
}

/** Notify canvas and UI subscribers when the OS preference changes at runtime. */
export function refreshReduceMotion():boolean {
  const effective = syncDocumentReduceMotion();
  for (const listener of motionListeners) {
    try {
      listener(effective);
    } catch {
      // Ignore subscriber errors
    }
  }
  return effective;
}

export function resetReduceMotionPreferenceForTests(): void {
  currentPreference = 'auto';
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.removeItem(REDUCE_MOTION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  syncDocumentReduceMotion();
}

export function subscribeReduceMotion(listener: MotionListener): () => void {
  motionListeners.add(listener);
  return () => {
    motionListeners.delete(listener);
  };
}
