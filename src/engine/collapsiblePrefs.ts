export const COLLAPSIBLE_PREFS_STORAGE_KEY = 'sw_lifesim_collapsible_prefs_v1';
export const GLOBAL_COLLAPSIBLE_STATE_KEY = '__global_menus_open__';

type Listener = () => void;

const listeners = new Set<Listener>();
let memoryCache: Record<string, boolean> | null = null;

function safeGetStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage?: Storage }).localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function loadCollapsiblePrefs(): Record<string, boolean> {
  if (memoryCache) return memoryCache;
  const storage = safeGetStorage();
  if (!storage) {
    memoryCache = {};
    return memoryCache;
  }
  try {
    const raw = storage.getItem(COLLAPSIBLE_PREFS_STORAGE_KEY);
    if (!raw) {
      memoryCache = {};
      return memoryCache;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const cleaned: Record<string, boolean> = {};
      for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof val === 'boolean') {
          cleaned[key] = val;
        }
      }
      memoryCache = cleaned;
      return memoryCache;
    }
  } catch {
    // Corrupted JSON falls back cleanly
  }
  memoryCache = {};
  return memoryCache;
}

function persistCollapsiblePrefs(next: Record<string, boolean>): void {
  memoryCache = next;
  const storage = safeGetStorage();
  if (storage) {
    try {
      storage.setItem(COLLAPSIBLE_PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  notifyListeners();
}

export function getCollapsiblePref(sectionKey: string, defaultOpen = true): boolean {
  const prefs = loadCollapsiblePrefs();
  if (Object.prototype.hasOwnProperty.call(prefs, sectionKey)) {
    return prefs[sectionKey];
  }
  if (Object.prototype.hasOwnProperty.call(prefs, GLOBAL_COLLAPSIBLE_STATE_KEY)) {
    return prefs[GLOBAL_COLLAPSIBLE_STATE_KEY];
  }
  return defaultOpen;
}

export function setCollapsiblePref(sectionKey: string, open: boolean): Record<string, boolean> {
  const current = loadCollapsiblePrefs();
  if (current[sectionKey] === open) return current;
  const next = { ...current, [sectionKey]: open };
  persistCollapsiblePrefs(next);
  return next;
}

export function toggleCollapsiblePref(sectionKey: string, defaultOpen = true): boolean {
  const nextOpen = !getCollapsiblePref(sectionKey, defaultOpen);
  setCollapsiblePref(sectionKey, nextOpen);
  return nextOpen;
}

export function setManyCollapsiblePrefs(
  updates: Record<string, boolean>
): Record<string, boolean> {
  const current = loadCollapsiblePrefs();
  let changed = false;
  const next = { ...current };
  for (const [key, value] of Object.entries(updates)) {
    if (next[key] !== value) {
      next[key] = value;
      changed = true;
    }
  }
  if (!changed) return current;
  persistCollapsiblePrefs(next);
  return next;
}

export function setAllMenusOpen(open: boolean): Record<string, boolean> {
  const next: Record<string, boolean> = { [GLOBAL_COLLAPSIBLE_STATE_KEY]: open };
  persistCollapsiblePrefs(next);
  return next;
}

export function getGlobalMenusState(): 'open' | 'collapsed' | 'mixed' {
  const prefs = loadCollapsiblePrefs();
  const hasGlobal = Object.prototype.hasOwnProperty.call(prefs, GLOBAL_COLLAPSIBLE_STATE_KEY);
  const globalVal = hasGlobal ? prefs[GLOBAL_COLLAPSIBLE_STATE_KEY] : null;
  const individualEntries = Object.entries(prefs).filter(
    ([key]) => key !== GLOBAL_COLLAPSIBLE_STATE_KEY
  );
  if (hasGlobal && globalVal !== null) {
    const hasDivergent = individualEntries.some(([, value]) => value !== globalVal);
    if (!hasDivergent) {
      return globalVal ? 'open' : 'collapsed';
    }
  }
  return 'mixed';
}

export function forceExpandSection(sectionKey: string): void {
  setCollapsiblePref(sectionKey, true);
}

export function resetCollapsiblePrefs(): void {
  memoryCache = {};
  const storage = safeGetStorage();
  if (storage) {
    try {
      storage.removeItem(COLLAPSIBLE_PREFS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  notifyListeners();
}

export function subscribeCollapsiblePrefs(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
