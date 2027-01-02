import { routedTab, migrateLegacyTabId } from './tabs';
import type {AttentionStatus} from './attention';
import type { PrimaryTabId } from './tabs';

export interface NavigationPrefs {
  initialized?: boolean;
  lastSubTabs: Partial<Record<PrimaryTabId, string>>;
  showAllUnlocked?: boolean;
  simpleMode?: boolean;
  disableTabSwipe?: boolean;
  returnToLifeAfterAgeUp?: boolean;
  recentPlanetIds?: string[];
  bookmarkedPlanetIds?: string[];
}

export interface TabBadgeItem {
  text: string;
  status?: AttentionStatus;
  targetTab: PrimaryTabId;
  targetSubTab?: string;
  scrollTargetId?: string;
  urgent?: boolean;
}

export interface TabBadgeInfo {
  id: PrimaryTabId;
  count: number;
  alert: boolean;
  label: string | null;
  reasons: string[];
  summary: string | null;
  items: TabBadgeItem[];
}

export type NavFrame =
  | {
      kind: 'tab';
      tab: PrimaryTabId;
      subTab?: string;
      scrollY: number;
      focusReturn?:{id?:string;testId?:string};
      label: string;
    }
  | {
      kind: 'hub';
      category: string;
      label: string;
    }
  | {
      kind: 'modal';
      modalId: string;
      label: string;
    };

export const NAV_PREFS_STORAGE_KEY = 'gc_nav_prefs_v2';

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeSubTabs(raw: unknown): Partial<Record<PrimaryTabId, string>> {
  const out: Partial<Record<PrimaryTabId, string>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const [k, val] of Object.entries(obj)) {
    if (typeof val === 'string' && val.trim() && !UNSAFE_KEYS.has(val.trim())) {
      const migrated = routedTab(migrateLegacyTabId(k), val.trim());
      out[migrated] = val.trim();
    }
  }
  return out;
}

function sanitizeIdList(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed && !UNSAFE_KEYS.has(trimmed) && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
        if (out.length >= maxLen) break;
      }
    }
  }
  return out;
}

export function createDefaultNavigationPrefs(): NavigationPrefs {
  return {
    initialized: true,
    lastSubTabs: {},
    showAllUnlocked: false,
    simpleMode: true,
    disableTabSwipe: false,
    returnToLifeAfterAgeUp: false,
    recentPlanetIds: [],
    bookmarkedPlanetIds: [],
  };
}

export function loadNavigationPrefs(): NavigationPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultNavigationPrefs();
    }
    const raw =
      window.localStorage.getItem(NAV_PREFS_STORAGE_KEY) ??
      window.localStorage.getItem('gc_nav_prefs_v1');
    if (!raw) return createDefaultNavigationPrefs();
    const parsed = JSON.parse(raw) as Partial<NavigationPrefs> | null;
    if (!parsed || typeof parsed !== 'object') return createDefaultNavigationPrefs();
    return {
      initialized: true,
      lastSubTabs: sanitizeSubTabs(parsed.lastSubTabs),
      showAllUnlocked: Boolean(parsed.showAllUnlocked),
      simpleMode: typeof parsed.simpleMode === 'boolean' ? parsed.simpleMode : true,
      disableTabSwipe: Boolean(parsed.disableTabSwipe),
      returnToLifeAfterAgeUp: Boolean(parsed.returnToLifeAfterAgeUp),
      recentPlanetIds: sanitizeIdList(parsed.recentPlanetIds, 6),
      bookmarkedPlanetIds: sanitizeIdList(parsed.bookmarkedPlanetIds, 8),
    };
  } catch {
    return createDefaultNavigationPrefs();
  }
}

export function saveNavigationPrefs(prefs: NavigationPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const payload: NavigationPrefs = {
      initialized: true,
      lastSubTabs: sanitizeSubTabs(prefs.lastSubTabs),
      showAllUnlocked: Boolean(prefs.showAllUnlocked),
      simpleMode: typeof prefs.simpleMode === 'boolean' ? prefs.simpleMode : true,
      disableTabSwipe: Boolean(prefs.disableTabSwipe),
      returnToLifeAfterAgeUp: Boolean(prefs.returnToLifeAfterAgeUp),
      recentPlanetIds: sanitizeIdList(prefs.recentPlanetIds, 6),
      bookmarkedPlanetIds: sanitizeIdList(prefs.bookmarkedPlanetIds, 8),
    };
    window.localStorage.setItem(NAV_PREFS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function toggleSimpleMode(prefs: NavigationPrefs): NavigationPrefs {
  const next: NavigationPrefs = {
    ...prefs,
    simpleMode: !(prefs.simpleMode ?? true),
  };
  saveNavigationPrefs(next);
  return next;
}

export function recordRecentPlanet(
  prefs: NavigationPrefs,
  planetId: string
): NavigationPrefs {
  const trimmed = planetId.trim();
  if (!trimmed || UNSAFE_KEYS.has(trimmed)) return prefs;
  const existing = prefs.recentPlanetIds ?? [];
  const nextList = [trimmed, ...existing.filter((id) => id !== trimmed)].slice(0, 6);
  const next: NavigationPrefs = { ...prefs, recentPlanetIds: nextList };
  saveNavigationPrefs(next);
  return next;
}

export function toggleBookmarkedPlanet(
  prefs: NavigationPrefs,
  planetId: string
): NavigationPrefs {
  const trimmed = planetId.trim();
  if (!trimmed || UNSAFE_KEYS.has(trimmed)) return prefs;
  const existing = prefs.bookmarkedPlanetIds ?? [];
  const nextList = existing.includes(trimmed)
    ? existing.filter((id) => id !== trimmed)
    : [trimmed, ...existing].slice(0, 8);
  const next: NavigationPrefs = { ...prefs, bookmarkedPlanetIds: nextList };
  saveNavigationPrefs(next);
  return next;
}

export function saveLastSubTab(
  prefs: NavigationPrefs,
  tab: PrimaryTabId,
  subTab: string
): NavigationPrefs {
  if (!subTab || UNSAFE_KEYS.has(subTab)) return prefs;
  const targetTab = routedTab(tab, subTab);
  if (prefs.lastSubTabs[targetTab] === subTab) return prefs;
  const next: NavigationPrefs = {
    ...prefs,
    initialized: true,
    lastSubTabs: {
      ...prefs.lastSubTabs,
      [targetTab]: subTab,
    },
  };
  saveNavigationPrefs(next);
  return next;
}
