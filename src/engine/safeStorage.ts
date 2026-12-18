const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function getLocalStorageSafe(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    return null;
  } catch {
    return null;
  }
}

export function readSafeJson<T>(key: string, fallback: T): T {
  const storage = getLocalStorageSafe();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw, (k, v) => (FORBIDDEN_KEYS.has(k) ? undefined : v));
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export function writeSafeJson(key: string, value: unknown): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
