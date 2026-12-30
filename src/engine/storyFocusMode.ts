export type LifePlayMode = 'story' | 'full';

export const PLAY_MODE_STORAGE_KEY = 'galactic_chronicle_play_mode_v1';

const listeners = new Set<(mode: LifePlayMode) => void>();

export function normalizePlayMode(value: unknown): LifePlayMode {
  return value === 'story' ? 'story' : 'full';
}

export function loadLifePlayMode(): LifePlayMode {
  if (typeof window === 'undefined' || !window.localStorage) return 'full';
  try {
    return normalizePlayMode(window.localStorage.getItem(PLAY_MODE_STORAGE_KEY));
  } catch {
    return 'full';
  }
}

export function saveLifePlayMode(mode: LifePlayMode): LifePlayMode {
  const normalized = normalizePlayMode(mode);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(PLAY_MODE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota / private-browsing failures.
    }
  }
  for (const listener of listeners) {
    listener(normalized);
  }
  return normalized;
}

export function subscribeLifePlayMode(listener: (mode: LifePlayMode) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export interface PlayModeSurfaceVisibility {
  showLensBar: boolean;
  showHoloSpin: boolean;
  showDivergenceStrip: boolean;
  showFullYearBrief: boolean;
  showStoryFocusBanner: boolean;
  maxPriorityItems: number;
}

/**
 * Pure presentation contract separating Story Focus mode from Full Datapad mode.
 */
export function getPlayModeVisibility(mode: LifePlayMode): PlayModeSurfaceVisibility {
  if (mode === 'story') {
    return {
      showLensBar: false,
      showHoloSpin: false,
      showDivergenceStrip: false,
      showFullYearBrief: false,
      showStoryFocusBanner: true,
      maxPriorityItems: 2,
    };
  }
  return {
    showLensBar: true,
    showHoloSpin: true,
    showDivergenceStrip: true,
    showFullYearBrief: true,
    showStoryFocusBanner: false,
    maxPriorityItems: 4,
  };
}
