import type { CharacterState, GameCatalog } from './types';
import { checkPromotionEligibility, getPlayableChildren } from './engine';
import { ensureStoryEngineState } from './storyEngine';
import { ensureSagaExpansionState } from './sagaExpansionEngine';
import { ensureLivingCompanionState } from './livingCompanions';
import { getCanonFlashpointsForCharacter } from './canonDivergence';

export type PrimaryTabId = 'chronicle' | 'career' | 'activities' | 'factions' | 'life';

export const PRIMARY_TAB_ORDER: PrimaryTabId[] = [
  'chronicle',
  'career',
  'activities',
  'factions',
  'life',
];

export const PRIMARY_TAB_LABELS: Record<PrimaryTabId, string> = {
  chronicle: 'Story',
  career: 'Jobs',
  activities: 'Actions',
  factions: 'Galaxy',
  life: 'Life',
};

export interface NavigationPrefs {
  initialized?: boolean;
  pinnedActionIds: string[];
  recentActionIds: string[];
  lastSubTabs: Partial<Record<PrimaryTabId, string>>;
}

export interface TabBadgeInfo {
  id: PrimaryTabId;
  count: number;
  alert: boolean;
  label: string | null;
}

export type NavFrame =
  | {
      kind: 'tab';
      tab: PrimaryTabId;
      subTab?: string;
      scrollY: number;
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

export const NAV_PREFS_STORAGE_KEY = 'gc_nav_prefs_v1';

const DEFAULT_PINNED_ACTIONS = [
  'lightsaber_forge',
  'living_companions',
  'galactic_exchange',
  'saga_crawl',
];

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeStringArray(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || UNSAFE_KEYS.has(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeSubTabs(raw: unknown): Partial<Record<PrimaryTabId, string>> {
  const out: Partial<Record<PrimaryTabId, string>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const tab of PRIMARY_TAB_ORDER) {
    const val = obj[tab];
    if (typeof val === 'string' && val.trim() && !UNSAFE_KEYS.has(val.trim())) {
      out[tab] = val.trim();
    }
  }
  return out;
}

export function createDefaultNavigationPrefs(): NavigationPrefs {
  return {
    initialized: true,
    pinnedActionIds: [...DEFAULT_PINNED_ACTIONS],
    recentActionIds: [],
    lastSubTabs: {},
  };
}

export function loadNavigationPrefs(): NavigationPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultNavigationPrefs();
    }
    const raw = window.localStorage.getItem(NAV_PREFS_STORAGE_KEY);
    if (!raw) return createDefaultNavigationPrefs();
    const parsed = JSON.parse(raw) as Partial<NavigationPrefs> | null;
    if (!parsed || typeof parsed !== 'object') return createDefaultNavigationPrefs();
    return {
      initialized: true,
      pinnedActionIds: sanitizeStringArray(parsed.pinnedActionIds, 8),
      recentActionIds: sanitizeStringArray(parsed.recentActionIds, 6),
      lastSubTabs: sanitizeSubTabs(parsed.lastSubTabs),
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
      pinnedActionIds: sanitizeStringArray(prefs.pinnedActionIds, 8),
      recentActionIds: sanitizeStringArray(prefs.recentActionIds, 6),
      lastSubTabs: sanitizeSubTabs(prefs.lastSubTabs),
    };
    window.localStorage.setItem(NAV_PREFS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function togglePinnedAction(prefs: NavigationPrefs, actionId: string): NavigationPrefs {
  if (!actionId || UNSAFE_KEYS.has(actionId)) return prefs;
  const exists = prefs.pinnedActionIds.includes(actionId);
  const nextPinned = exists
    ? prefs.pinnedActionIds.filter((id) => id !== actionId)
    : [actionId, ...prefs.pinnedActionIds].slice(0, 8);
  const next: NavigationPrefs = {
    ...prefs,
    initialized: true,
    pinnedActionIds: nextPinned,
  };
  saveNavigationPrefs(next);
  return next;
}

export function recordRecentAction(prefs: NavigationPrefs, actionId: string): NavigationPrefs {
  if (!actionId || UNSAFE_KEYS.has(actionId)) return prefs;
  const nextRecent = [actionId, ...prefs.recentActionIds.filter((id) => id !== actionId)].slice(
    0,
    6
  );
  const next: NavigationPrefs = {
    ...prefs,
    initialized: true,
    recentActionIds: nextRecent,
  };
  saveNavigationPrefs(next);
  return next;
}

export function saveLastSubTab(
  prefs: NavigationPrefs,
  tab: PrimaryTabId,
  subTab: string
): NavigationPrefs {
  if (!subTab || UNSAFE_KEYS.has(subTab)) return prefs;
  if (prefs.lastSubTabs[tab] === subTab) return prefs;
  const next: NavigationPrefs = {
    ...prefs,
    initialized: true,
    lastSubTabs: {
      ...prefs.lastSubTabs,
      [tab]: subTab,
    },
  };
  saveNavigationPrefs(next);
  return next;
}

export function computeTabBadges(
  state: CharacterState,
  catalog: GameCatalog,
  unreadEventNotice: 'galactic' | 'character' | null = null
): Record<PrimaryTabId, TabBadgeInfo> {
  if (!state.alive) {
    const hasLivingHeir = getPlayableChildren(state).some((c) => c.alive !== false);
    return {
      chronicle: { id: 'chronicle', count: 0, alert: false, label: null },
      career: { id: 'career', count: 0, alert: false, label: null },
      activities: { id: 'activities', count: 0, alert: false, label: null },
      factions: { id: 'factions', count: 0, alert: false, label: null },
      life: {
        id: 'life',
        count: hasLivingHeir ? 1 : 0,
        alert: false,
        label: hasLivingHeir ? 'Heir' : null,
      },
    };
  }

  const storyEngine = ensureStoryEngineState(state);
  const urgentClocks = storyEngine.clocks.filter(
    (c) => c.status === 'active' && c.maxSegments - c.segments <= 2
  ).length;
  const chronicleCount = (unreadEventNotice ? 1 : 0) + urgentClocks;
  const chronicleAlert = unreadEventNotice === 'galactic' || urgentClocks > 0;

  const promoEligible = state.currentJobId
    ? checkPromotionEligibility(state, catalog).eligible
    : false;
  const espionageCritical = Boolean(state.espionage?.active && state.espionage.coverIntegrity <= 30);
  const careerCount =
    (promoEligible ? 1 : 0) +
    (state.pendingPromotionOffer ? 1 : 0) +
    (state.pendingCareerMilestoneId ? 1 : 0) +
    (espionageCritical ? 1 : 0);

  const saga = ensureSagaExpansionState(state, catalog);
  const activeBounty = state.bountyGuild?.activeContract ? 1 : 0;
  const activeHeist = saga.underworldEmpire?.activeHeist ? 1 : 0;
  const actionsReady = !state.prison ? Math.max(0, state.actionsRemaining) : 0;
  const activitiesCount = actionsReady + activeBounty + activeHeist;

  const activeSiegesCount = (state.activeSieges ?? []).length;
  const activeConquestCount = saga.activeConquest ? 1 : 0;
  const openFlashpointsCount = getCanonFlashpointsForCharacter(state, catalog).filter(
    (fp) => fp.eligible && !fp.enacted
  ).length;
  const factionsCount = activeSiegesCount + activeConquestCount + openFlashpointsCount;

  const companions = ensureLivingCompanionState(state);
  const questReadyCount = companions.roster.filter(
    (c) =>
      (!c.stageOneCompleted && c.loyalty >= 30) ||
      (c.stageOneCompleted && !c.stageTwoCompleted && c.loyalty >= 65)
  ).length;
  const prisonAlert = Boolean(state.prison);
  const lifeCount = (prisonAlert ? 1 : 0) + questReadyCount;

  return {
    chronicle: {
      id: 'chronicle',
      count: chronicleCount,
      alert: chronicleAlert,
      label: unreadEventNotice ? 'New' : urgentClocks > 0 ? String(urgentClocks) : null,
    },
    career: {
      id: 'career',
      count: careerCount,
      alert: espionageCritical || promoEligible,
      label: promoEligible ? 'Promote' : careerCount > 0 ? String(careerCount) : null,
    },
    activities: {
      id: 'activities',
      count: activitiesCount,
      alert: activeBounty > 0 || activeHeist > 0,
      label: activitiesCount > 0 ? String(activitiesCount) : null,
    },
    factions: {
      id: 'factions',
      count: factionsCount,
      alert: activeSiegesCount > 0 || activeConquestCount > 0,
      label: factionsCount > 0 ? String(factionsCount) : null,
    },
    life: {
      id: 'life',
      count: lifeCount,
      alert: prisonAlert,
      label: prisonAlert ? 'Cell' : lifeCount > 0 ? String(lifeCount) : null,
    },
  };
}

export function pushNavFrame(stack: NavFrame[], frame: NavFrame): NavFrame[] {
  const top = stack[stack.length - 1];
  if (
    top &&
    top.kind === frame.kind &&
    top.label === frame.label &&
    ((top.kind === 'modal' && frame.kind === 'modal' && top.modalId === frame.modalId) ||
      (top.kind === 'tab' &&
        frame.kind === 'tab' &&
        top.tab === frame.tab &&
        top.subTab === frame.subTab))
  ) {
    return stack;
  }
  return [...stack, frame].slice(-10);
}

export function popNavFrame(stack: NavFrame[]): { popped: NavFrame | null; nextStack: NavFrame[] } {
  if (stack.length === 0) return { popped: null, nextStack: [] };
  const popped = stack[stack.length - 1];
  return { popped, nextStack: stack.slice(0, -1) };
}

export function buildBreadcrumbTrail(stack: NavFrame[], currentLabel: string): string[] {
  const crumbs: string[] = [];
  for (const frame of stack.slice(-3)) {
    if (frame.label && crumbs[crumbs.length - 1] !== frame.label) {
      crumbs.push(frame.label);
    }
  }
  if (currentLabel && crumbs[crumbs.length - 1] !== currentLabel) {
    crumbs.push(currentLabel);
  }
  return crumbs;
}

export function detectHorizontalSwipe(
  dx: number,
  dy: number,
  elapsedMs: number
): 'next' | 'prev' | null {
  if (elapsedMs > 700) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < 56) return null;
  if (absX <= absY * 1.55) return null;
  return dx < 0 ? 'next' : 'prev';
}

export function getAdjacentTab(
  currentTab: PrimaryTabId,
  direction: 'next' | 'prev'
): PrimaryTabId | null {
  const idx = PRIMARY_TAB_ORDER.indexOf(currentTab);
  if (idx === -1) return null;
  const nextIdx = direction === 'next' ? idx + 1 : idx - 1;
  if (nextIdx < 0 || nextIdx >= PRIMARY_TAB_ORDER.length) return null;
  return PRIMARY_TAB_ORDER[nextIdx];
}
