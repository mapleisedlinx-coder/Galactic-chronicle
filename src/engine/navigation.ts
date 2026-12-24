import { frontPriority } from './frontlines';
import type { CharacterState, GameCatalog } from './types';
import { hasActionPoints, isOutOfActions } from './actionPoints';
import { checkPromotionEligibility } from './simulation/promotions';
import { ADULT_AGE, getPlayableChildren } from './enginePrimitives';
import { MEDBAY_PATCH_COST } from './simulation/medicalCare';
import { ensureSagaExpansionState } from './saga/state';
import {
  ensureLivingCompanionState,
  getLivingCompanionDef,
} from './livingCompanions';
import { getCanonFlashpointsForCharacter } from './canonDivergence';
import { ensureYouthJourneyState, getYouthStageForAge } from './youthEngine';
import { evaluateCareerGoalProgress } from './careerGoalPlanner';
import { isActiveJediYoungling } from './jediYounglingRecruitment';
import { getYearlySovereignAgenda } from './sovereignAgenda';

export type PrimaryTabId = 'self' | 'path' | 'galaxy' | 'assets' | 'chronicle';

export type LegacyTabId = PrimaryTabId | 'career' | 'activities' | 'factions' | 'life';

export const PRIMARY_TAB_ORDER: PrimaryTabId[] = [
  'self',
  'path',
  'galaxy',
  'assets',
  'chronicle',
];

export const PRIMARY_TAB_LABELS: Record<PrimaryTabId, string> = {
  self: 'My Life',
  path: 'Career',
  galaxy: 'Galaxy',
  assets: 'Assets',
  chronicle: 'Chronicle',
};

const ASSETS_SUB_TABS = new Set([
  'assets',
  'wealth',
  'trade_market',
  'shop',
  'travel',
  'travel_fleet',
  'ships',
  'gear',
  'gear_force_crime',
  'crime',
  'rackets',
  'stronghold',
  'venues',
  'stocks',
  'debt',
  'cargo',
  'loadout',
  'powers',
  'lineage',
  'decks',
  'winds',
  'tribunal',
]);

export function routedTab(tab: PrimaryTabId, subTab?: string | null): PrimaryTabId {
  if (tab === 'self' && subTab && ASSETS_SUB_TABS.has(subTab)) {
    return 'assets';
  }
  return tab;
}

export function migrateLegacyTabId(tab: string | null | undefined): PrimaryTabId {
  switch (tab) {
    case 'story':
    case 'chronicle':
      return 'chronicle';
    case 'empire':
    case 'assets':
      return 'assets';
    case 'self':
    case 'life':
      return 'self';
    case 'path':
    case 'career':
    case 'activities':
      return 'path';
    case 'galaxy':
    case 'factions':
      return 'galaxy';
    default:
      return 'chronicle';
  }
}

export type LifeStageId = 'early_childhood' | 'youth' | 'teen' | 'adult';

export interface LifeStageProfile {
  id: LifeStageId;
  label: string;
  shortLabel: string;
  ageRangeLabel: string;
  isIncarcerated: boolean;
  isYouth: boolean;
  tabLabels: Record<PrimaryTabId, string>;
  visibleSelfSubTabs: Array<
    'family_daily' | 'travel_fleet' | 'trade_market' | 'gear_force_crime' | 'fame_legacy'
  >;
  visiblePathModes: Array<'career' | 'ops'>;
  visibleGalaxySubTabs: Array<'factions' | 'galaxy_sieges' | 'canon_arcs' | 'sovereignty'>;
  nextUnlockAge: number | null;
  nextUnlockSummary: string | null;
}

export function getLifeStageProfile(
  state: CharacterState,
  showAllUnlocked = false
): LifeStageProfile {
  const isIncarcerated = Boolean(state.prison);
  const age = state.age;

  let id: LifeStageId = 'adult';
  let label = 'Galactic Citizen';
  let shortLabel = 'Adult';
  let ageRangeLabel = 'Age 17+';
  let nextUnlockAge: number | null = null;
  let nextUnlockSummary: string | null = null;

  if (age <= 5) {
    id = 'early_childhood';
    label = 'Early Childhood';
    shortLabel = 'Cradle';
    ageRangeLabel = 'Ages 0–5';
    nextUnlockAge = 6;
    nextUnlockSummary = 'Age 6 unlocks Youth Crews, Schooling & Local Districts';
  } else if (age <= 12) {
    id = 'youth';
    label = 'Youth & Crew';
    shortLabel = 'Youth';
    ageRangeLabel = 'Ages 6–12';
    nextUnlockAge = 13;
    nextUnlockSummary = 'Age 13 unlocks Teen Hustles, Force Focus & Rites of Passage';
  } else if (age <= 16) {
    id = 'teen';
    label = 'Coming of Age';
    shortLabel = 'Teen';
    ageRangeLabel = 'Ages 13–16';
    nextUnlockAge = 17;
    nextUnlockSummary = 'Age 17 unlocks Full Galactic Careers, Starships & Faction Power';
  }

  const isYouth = age <= 16;

  if (showAllUnlocked || id === 'adult') {
    return {
      id,
      label: isIncarcerated ? 'Detention Lockdown' : label,
      shortLabel: isIncarcerated ? 'Cell' : shortLabel,
      ageRangeLabel,
      isIncarcerated,
      isYouth,
      tabLabels: {
        chronicle: 'Chronicle',
        self: isIncarcerated ? 'Cell' : 'My Life',
        path: isYouth ? 'Youth' : 'Career',
        galaxy: 'Galaxy',
        assets: 'Assets',
      },
      visibleSelfSubTabs: [
        'family_daily',
        'gear_force_crime',
        'trade_market',
        'travel_fleet',
        'fame_legacy',
      ],
      visiblePathModes: ['career', 'ops'],
      visibleGalaxySubTabs: ['factions', 'galaxy_sieges', 'canon_arcs', 'sovereignty'],
      nextUnlockAge,
      nextUnlockSummary,
    };
  }

  if (id === 'early_childhood') {
    const isJediYoungling = isActiveJediYoungling(state);
    return {
      id,
      label: isIncarcerated
        ? 'Detention Lockdown'
        : isJediYoungling
          ? 'Jedi Temple Youngling'
          : label,
      shortLabel: isIncarcerated
        ? 'Cell'
        : isJediYoungling
          ? 'Youngling'
          : shortLabel,
      ageRangeLabel,
      isIncarcerated,
      isYouth: true,
      tabLabels: {
        chronicle: 'Chronicle',
        self: isIncarcerated ? 'Cell' : 'My Life',
        path: isJediYoungling ? 'Temple' : 'Grow',
        galaxy: 'Galaxy',
        assets: 'Assets',
      },
      visibleSelfSubTabs: isIncarcerated
        ? ['gear_force_crime', 'family_daily']
        : isJediYoungling
          ? ['family_daily', 'gear_force_crime', 'fame_legacy']
          : ['family_daily', 'fame_legacy'],
      visiblePathModes: isJediYoungling ? ['career', 'ops'] : ['ops'],
      visibleGalaxySubTabs: ['factions', 'galaxy_sieges'],
      nextUnlockAge,
      nextUnlockSummary: isJediYoungling
        ? 'Train at the Coruscant Jedi Temple — Padawan trials unlock at Age 12'
        : nextUnlockSummary,
    };
  }

  if (id === 'youth') {
    return {
      id,
      label: isIncarcerated ? 'Detention Lockdown' : label,
      shortLabel: isIncarcerated ? 'Cell' : shortLabel,
      ageRangeLabel,
      isIncarcerated,
      isYouth: true,
      tabLabels: {
        chronicle: 'Chronicle',
        self: isIncarcerated ? 'Cell' : 'My Life',
        path: 'Youth',
        galaxy: 'Galaxy',
        assets: 'Assets',
      },
      visibleSelfSubTabs: isIncarcerated
        ? ['gear_force_crime', 'family_daily']
        : ['family_daily', 'gear_force_crime', 'fame_legacy'],
      visiblePathModes: ['ops', 'career'],
      visibleGalaxySubTabs: ['factions', 'galaxy_sieges'],
      nextUnlockAge,
      nextUnlockSummary,
    };
  }

  // Teen (Ages 13–16)
  return {
    id,
    label: isIncarcerated ? 'Detention Lockdown' : label,
    shortLabel: isIncarcerated ? 'Cell' : shortLabel,
    ageRangeLabel,
    isIncarcerated,
    isYouth: true,
    tabLabels: {
      chronicle: 'Chronicle',
      self: isIncarcerated ? 'Cell' : 'My Life',
      path: 'Career',
      galaxy: 'Galaxy',
      assets: 'Assets',
    },
    visibleSelfSubTabs: isIncarcerated
      ? ['gear_force_crime', 'family_daily']
      : ['family_daily', 'gear_force_crime', 'trade_market', 'fame_legacy'],
    visiblePathModes: ['ops', 'career'],
    visibleGalaxySubTabs: ['factions', 'galaxy_sieges', 'canon_arcs'],
    nextUnlockAge,
    nextUnlockSummary,
  };
}

export interface TurnDirective {
  id: string;
  kicker: string;
  title: string;
  detail: string;
  ctaLabel: string;
  tone: 'amber' | 'red' | 'sage' | 'ice';
  actionKind: 'switch_tab' | 'age_up' | 'open_command' | 'medbay' | 'promote';
  targetTab?: PrimaryTabId;
  targetSubTab?: string;
}

export function computeNextTurnDirective(
  state: CharacterState,
  catalog: GameCatalog
): TurnDirective {
  if (!state.alive) {
    return {
      id: 'life_concluded',
      kicker: 'RECORD CLOSED',
      title: 'Chronicle Complete',
      detail: 'Review your legacy dossier or continue your bloodline through a living heir.',
      ctaLabel: 'Open Legacy',
      tone: 'amber',
      actionKind: 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'fame_legacy',
    };
  }

  if (state.prison) {
    return {
      id: 'detention_lockdown',
      kicker: 'DETENTION ALERT',
      title: `Incarcerated at ${state.prison.facilityName}`,
      detail: `${state.prison.yearsRemaining} yr remaining · Serve labor, bribe guards, or attempt a breakout.`,
      ctaLabel: 'Open Cell',
      tone: 'red',
      actionKind: 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'cell',
    };
  }

  if (state.activeInjury || state.stats.health <= 28) {
    const canPatch = hasActionPoints(state) && state.credits >= MEDBAY_PATCH_COST;
    return {
      id: 'medical_alert',
      kicker: 'VITALS CRITICAL',
      title: state.activeInjury ? `Injury: ${state.activeInjury.name}` : 'Health Critically Low',
      detail: canPatch
        ? `${state.stats.health}/100 HP · ${state.activeInjury ? 'Clear injury' : 'Restore health'} for 1 AP and ${MEDBAY_PATCH_COST} cr.`
        : isOutOfActions(state)
          ? 'No actions left. Check Med-Bay Care in Life for treatment without AP.'
          : `Health at ${state.stats.health}/100. A patch costs ${MEDBAY_PATCH_COST} cr and 1 AP.`,
      ctaLabel: canPatch ? 'Medbay Patch' : 'Open Health',
      tone: 'red',
      actionKind: canPatch ? 'medbay' : 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'health',
    };
  }

  if (state.currentJobId && checkPromotionEligibility(state, catalog).eligible) {
    return {
      id: 'promotion_ready',
      kicker: 'CAREER ADVANCEMENT',
      title: 'Promotion Available',
      detail: 'You meet all requirements for the next rank tier and higher annual pay.',
      ctaLabel: 'Claim Rank',
      tone: 'sage',
      actionKind: 'switch_tab',
      targetTab: 'path',
      targetSubTab: 'active',
    };
  }

  if (state.pinnedCareerGoal) {
    const pinnedEval = evaluateCareerGoalProgress(state, catalog);
    if (pinnedEval?.canApplyNow) {
      return {
        id: 'pinned_goal_ready',
        kicker: 'PINNED GOAL UNLOCKED',
        title: `Ready to Apply: ${pinnedEval.goal.title}`,
        detail: `You meet 100% of requirements for ${pinnedEval.goal.title} (${pinnedEval.goal.salary.toLocaleString()} cr/yr).`,
        ctaLabel: 'Claim Commission',
        tone: 'sage',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'jobs',
      };
    }
  }

  // Childhood & Youth loop priority (Ages 0–16)
  if (state.age <= 16) {
    const journey = ensureYouthJourneyState(state);
    const stage = getYouthStageForAge(state.age);
    const needsKeepsake = !journey.firstKeepsakeId;
    const needsDrill = journey.drillPlayedAge !== state.age;
    const needsCaper = journey.caperPlayedAge !== state.age;
    const needsRite = state.age >= 15 && !journey.riteCompletedId;
    const youthPending =
      (needsKeepsake ? 1 : 0) +
      (needsDrill ? 1 : 0) +
      (needsCaper ? 1 : 0) +
      (needsRite ? 1 : 0);

    if (youthPending > 0) {
      const nextTask = needsKeepsake
        ? 'Choose your first childhood keepsake'
        : needsRite
          ? 'Complete your Coming-of-Age Rite of Passage'
          : needsDrill
            ? `Run the ${stage.drillTitle} timing drill`
            : `Play an Age ${state.age} childhood adventure`;
      return {
        id: 'youth_milestone',
        kicker: `${stage.title.toUpperCase()} · AGE ${state.age}`,
        title: `${youthPending} Childhood ${youthPending === 1 ? 'Activity' : 'Activities'} Ready`,
        detail: nextTask,
        ctaLabel: 'Open Youth Hub',
        tone: 'amber',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'planet',
      };
    }

    if (state.age >= 6 && !journey.clubId) {
      return {
        id: 'youth_club',
        kicker: 'YOUTH PROGRESSION',
        title: 'Join a Youth Crew',
        detail: 'Pick an after-hours crew for annual stat bonuses and pocket credits.',
        ctaLabel: 'Pick Crew',
        tone: 'ice',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'planet',
      };
    }

    return {
      id: 'youth_advance',
      kicker: `AGE ${state.age} COMPLETE`,
      title: 'Ready for the Next Year',
      detail:
        state.age === 16
          ? 'Adulthood begins next year—careers, starships, and galactic politics unlock.'
          : 'All childhood actions for this year are done. Advance to unlock new capers.',
      ctaLabel: 'Advance +1 Year',
      tone: 'sage',
      actionKind: 'age_up',
    };
  }

  // Adult flow (Ages 17+)
  if (!state.currentJobId && !state.retirement && state.age < 65) {
    return {
      id: 'select_career',
      kicker: 'CAREER UNASSIGNED',
      title: 'Choose Your Galactic Path',
      detail: 'Enlist in a faction career, freelance in the Rim, or build a business.',
      ctaLabel: 'Browse careers',
      tone: 'amber',
      actionKind: 'switch_tab',
      targetTab: 'path',
      targetSubTab: 'market',
    };
  }

  if (hasActionPoints(state)) {
    return {
      id: 'actions_ready',
      kicker: 'TURN OPERATIONS',
      title: state.sandboxRules?.unlimitedActions ? 'Unlimited actions' : `${state.actionsRemaining} Action${state.actionsRemaining === 1 ? '' : 's'} Remaining`,
      detail: 'Train skills, run operations, build bonds, or launch a quick action.',
      ctaLabel: 'Quick Actions',
      tone: 'ice',
      actionKind: 'open_command',
    };
  }

  return {
    id: 'turn_complete',
    kicker: 'CYCLE COMPLETE',
    title: 'All Annual Actions Used',
    detail: 'Advance the galactic calendar to collect income and trigger new events.',
    ctaLabel: 'Advance +1 Year',
    tone: 'sage',
    actionKind: 'age_up',
  };
}

export interface PriorityActionSuggestion {
  id: string;
  label: string;
  meta: string;
  tone: TurnDirective['tone'];
  directive: TurnDirective;
}

/**
 * Surfaces up to 3 high-relevance secondary actions across deep game systems
 * (companion quests, strained family bonds, canon flashpoints, Temple training,
 * active sieges) so mobile players never miss key arcs.
 */
export function computePrioritySuggestions(
  state: CharacterState,
  catalog: GameCatalog,
  primaryDirectiveId?: string
): PriorityActionSuggestion[] {
  if (!state.alive || state.prison) return [];

  const out: PriorityActionSuggestion[] = [];
  const push = (item: PriorityActionSuggestion) => {
    if (out.length >= 3) return;
    if (primaryDirectiveId && item.id === primaryDirectiveId) return;
    if (out.some((existing) => existing.id === item.id)) return;
    out.push(item);
  };

  // 1. Active Jedi Youngling Temple drills
  if (isActiveJediYoungling(state) && hasActionPoints(state)) {
    push({
      id: 'temple_youngling_drills',
      label: 'Temple Youngling Drills',
      meta: 'Coruscant',
      tone: 'ice',
      directive: {
        id: 'temple_youngling_drills',
        kicker: 'JEDI TEMPLE',
        title: 'Temple Youngling Training',
        detail: 'Practice saber shii-cho, Force balance, and archive study.',
        ctaLabel: 'Open Temple',
        tone: 'ice',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'duty',
      },
    });
  }

  // 1b. Yearly Sovereign Agenda awaiting ruling decision (Tier 10+)
  const sovereignAgendaSnap = getYearlySovereignAgenda(state, catalog);
  if (sovereignAgendaSnap.unlocked && !sovereignAgendaSnap.resolvedThisYear && sovereignAgendaSnap.agenda) {
    const isCrisis = sovereignAgendaSnap.agenda.isEmergency || sovereignAgendaSnap.stabilityScore < 55;
    push({
      id: 'yearly_sovereign_agenda',
      label: sovereignAgendaSnap.agenda.isEmergency ? 'Stability Crisis Agenda' : 'Yearly Sovereign Agenda',
      meta: `${sovereignAgendaSnap.stabilityScore}% ${sovereignAgendaSnap.stabilityBand.label}`,
      tone: isCrisis ? 'red' : 'amber',
      directive: {
        id: 'yearly_sovereign_agenda',
        kicker: sovereignAgendaSnap.agenda.kicker,
        title: sovereignAgendaSnap.agenda.title,
        detail: `Set your yearly ruling decree · Stability ${sovereignAgendaSnap.stabilityScore}% (${sovereignAgendaSnap.stabilityBand.label}).`,
        ctaLabel: 'Open Command Room',
        tone: isCrisis ? 'red' : 'amber',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'supremacy',
      },
    });
  }

  // 2. Living Companion personal quest ready
  const companions = ensureLivingCompanionState(state);
  const readyCompanion = companions.roster.find(
    (c) =>
      (!c.stageOneCompleted && c.loyalty >= 30) ||
      (c.stageOneCompleted && !c.stageTwoCompleted && c.loyalty >= 65)
  );
  if (readyCompanion) {
    const companionName = getLivingCompanionDef(readyCompanion.companionId)?.name ?? 'Companion';
    push({
      id: 'companion_quest_ready',
      label: `${companionName} Quest`,
      meta: 'Loyalty arc',
      tone: 'sage',
      directive: {
        id: 'companion_quest_ready',
        kicker: 'COMPANION ARC',
        title: `${companionName} Has a Personal Mission`,
        detail: 'Advance their loyalty chapter for unique crew bonuses.',
        ctaLabel: 'Open Crew',
        tone: 'sage',
        actionKind: 'switch_tab',
        targetTab: 'self',
        targetSubTab: 'family',
      },
    });
  }

  // 5. Strained spouse or child relationship
  const strainedFamily = (state.relationships ?? []).find(
    (r) => r.alive !== false && (r.married || r.isChild) && r.affinity < 45
  );
  if (strainedFamily) {
    push({
      id: 'strained_family_bond',
      label: `Reconnect: ${strainedFamily.name}`,
      meta: `${strainedFamily.affinity}% bond`,
      tone: 'amber',
      directive: {
        id: 'strained_family_bond',
        kicker: 'HOUSEHOLD',
        title: `${strainedFamily.name} Needs Attention`,
        detail: 'Spend quality time before distance cools the relationship.',
        ctaLabel: 'Visit Family',
        tone: 'amber',
        actionKind: 'switch_tab',
        targetTab: 'self',
        targetSubTab: 'family',
      },
    });
  }

  // 6. Active Galactic Siege or Planetary Conquest (Age 16+)
  const saga = ensureSagaExpansionState(state, catalog);
  if (state.age >= ADULT_AGE && ((state.activeSieges ?? []).length > 0 || saga.activeConquest)) {
    push({
      id: 'active_galactic_siege',
      label: saga.activeConquest ? 'Planetary Conquest' : 'Active Sector Siege',
      meta: 'Warfront',
      tone: 'red',
      directive: {
        id: 'active_galactic_siege',
        kicker: 'WARFRONT',
        title: 'Sector Warfront Active',
        detail: 'Deploy fleets or strike teams to tip galactic control.',
        ctaLabel: 'Open Galaxy',
        tone: 'red',
        actionKind: 'switch_tab',
        targetTab: 'galaxy',
        targetSubTab: 'wars',
      },
    });
  }

  // 7. Canon Flashpoint ready to enact (Age 13+)
  if (state.age >= 13) {
    const openFlashpoint = getCanonFlashpointsForCharacter(state, catalog).find(
      (fp) => fp.eligible && !fp.enacted
    );
    if (openFlashpoint) {
      push({
        id: 'canon_flashpoint_ready',
        label: 'Canon Flashpoint Ready',
        meta: 'Rewrite history',
        tone: 'ice',
        directive: {
          id: 'canon_flashpoint_ready',
          kicker: 'CANON DIVERGENCE',
          title: openFlashpoint.def.title,
          detail: 'Intervene in a pivotal turning point of the galaxy.',
          ctaLabel: 'View Flashpoint',
          tone: 'ice',
          actionKind: 'switch_tab',
          targetTab: 'galaxy',
          targetSubTab: 'timeline',
        },
      });
    }
  }

  return out;
}

export interface NavigationPrefs {
  initialized?: boolean;
  lastSubTabs: Partial<Record<PrimaryTabId, string>>;
  showAllUnlocked?: boolean;
  disableTabSwipe?: boolean;
  recentPlanetIds?: string[];
  bookmarkedPlanetIds?: string[];
}

export interface TabBadgeItem {
  text: string;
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
    disableTabSwipe: false,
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
      disableTabSwipe: Boolean(parsed.disableTabSwipe),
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
      disableTabSwipe: Boolean(prefs.disableTabSwipe),
      recentPlanetIds: sanitizeIdList(prefs.recentPlanetIds, 6),
      bookmarkedPlanetIds: sanitizeIdList(prefs.bookmarkedPlanetIds, 8),
    };
    window.localStorage.setItem(NAV_PREFS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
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

export function computeTabBadges(
  state: CharacterState,
  catalog: GameCatalog,
  unreadEventNotice: 'galactic' | 'character' | null = null
): Record<PrimaryTabId, TabBadgeInfo> {
  const buildBadge = (
    id: PrimaryTabId,
    count: number,
    alert: boolean,
    label: string | null,
    items: TabBadgeItem[]
  ): TabBadgeInfo => {
    const reasons = items.map((item) => item.text);
    return {
      id,
      count,
      alert,
      label,
      reasons,
      summary: reasons.length > 0 ? reasons.join(' · ') : null,
      items,
    };
  };

  if (!state.alive) {
    const hasLivingHeir = getPlayableChildren(state).some((c) => c.alive !== false);
    const selfItems: TabBadgeItem[] = hasLivingHeir
      ? [
          {
            text: 'Living heir ready to continue dynasty',
            targetTab: 'self',
            targetSubTab: 'family',
            scrollTargetId: 'life-social',
          },
        ]
      : [];
    return {
      chronicle: buildBadge('chronicle', 0, false, null, []),
      self: buildBadge('self', hasLivingHeir ? 1 : 0, false, hasLivingHeir ? 'Heir' : null, selfItems),
      path: buildBadge('path', 0, false, null, []),
      galaxy: buildBadge('galaxy', 0, false, null, []),
      assets: buildBadge('assets', 0, false, null, []),
    };
  }

  let youthReady = 0;
  const youthItems: TabBadgeItem[] = [];
  if (state.age <= 16) {
    const journey = ensureYouthJourneyState(state);
    if (!journey.firstKeepsakeId) {
      youthReady += 1;
      youthItems.push({
        text: 'Choose first keepsake',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-first-keepsake',
      });
    }
    if (journey.drillPlayedAge !== state.age) {
      youthReady += 1;
      youthItems.push({
        text: 'Yearly youth drill',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-reflex-drill',
      });
    }
    if (journey.caperPlayedAge !== state.age) {
      youthReady += 1;
      youthItems.push({
        text: 'Yearly youth caper',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-capers-section',
      });
    }
    if (state.age >= 15 && !journey.riteCompletedId) {
      youthReady += 1;
      youthItems.push({
        text: 'Rite of passage ready',
        targetTab: 'path',
        targetSubTab: 'planet',
        scrollTargetId: 'youth-rite-section',
      });
    }
  }

  const chronicleCount = unreadEventNotice ? 1 : 0;
  const chronicleAlert = unreadEventNotice === 'galactic';
  const chronicleItems: TabBadgeItem[] =
    unreadEventNotice === 'galactic'
      ? [
          {
            text: 'Unread galactic event',
            targetTab: 'chronicle',
            targetSubTab: 'feed',
            scrollTargetId: 'chronicle-log',
            urgent: true,
          },
        ]
      : unreadEventNotice === 'character'
        ? [
            {
              text: 'Unread personal event',
              targetTab: 'chronicle',
              targetSubTab: 'feed',
              scrollTargetId: 'chronicle-log',
            },
          ]
        : [];

  const promoEligible = state.currentJobId
    ? checkPromotionEligibility(state, catalog).eligible
    : false;
  const espionageCritical = Boolean(state.espionage?.active && state.espionage.coverIntegrity <= 30);
  const saga = ensureSagaExpansionState(state, catalog);
  const activeBounty = state.bountyGuild?.activeContract ? 1 : 0;
  const activeHeist = saga.underworldEmpire?.activeHeist ? 1 : 0;
  const activeRescue = !state.prison && !state.pendingCourtMartial && state.beacon && state.beacon.stage < 3 ? 1 : 0;
  const buybackCount = state.pendingAssetBuybacks?.length ?? 0;
  const assetAlerts = state.prison ? 0 :
    Number(Boolean(state.pendingCourtMartial)) + buybackCount;
  const hasFreightManifest = !state.prison && Boolean(state.winds?.manifest);
  const assetCount = assetAlerts + Number(hasFreightManifest);
  const assetItems: TabBadgeItem[] = [];
  if (!state.prison) {
    if (state.pendingCourtMartial) {
      assetItems.push({
        text: 'Court-martial pending',
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'recovery-and-alias-panel',
        urgent: true,
      });
    }
    if (buybackCount > 0) {
      assetItems.push({
        text: buybackCount === 1 ? '1 asset buyback offer' : `${buybackCount} asset buyback offers`,
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'recovery-and-alias-panel',
        urgent: true,
      });
    }
    if (hasFreightManifest) {
      assetItems.push({
        text: 'Active freight manifest',
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'trade-winds',
      });
    }
  }

  const urgentFrontline = Boolean(frontPriority(state)?.urgent);
  const sovereignAgendaSnap = getYearlySovereignAgenda(state, catalog);
  const sovereignAgendaPending = Boolean(
    sovereignAgendaSnap.unlocked && !sovereignAgendaSnap.resolvedThisYear
  );
  const sovereignAgendaAlert = Boolean(
    sovereignAgendaPending &&
      (sovereignAgendaSnap.stabilityScore < 55 || sovereignAgendaSnap.effectiveTier >= 15)
  );
  const pathCount =
    (promoEligible ? 1 : 0) +
    (state.pendingPromotionOffer ? 1 : 0) +
    (state.pendingCareerMilestoneId ? 1 : 0) +
    (espionageCritical ? 1 : 0) +
    activeBounty +
    activeHeist +
    activeRescue +
    (urgentFrontline ? 1 : 0) +
    (sovereignAgendaPending ? 1 : 0) +
    (state.prison ? 0 : youthReady);
  const pathItems: TabBadgeItem[] = [];
  if (sovereignAgendaPending) {
    pathItems.push({
      text: sovereignAgendaSnap.agenda?.isEmergency
        ? 'Stability crisis awaiting decree'
        : 'Yearly Sovereign Agenda awaiting decree',
      targetTab: 'path',
      targetSubTab: 'supremacy',
      scrollTargetId: 'yearly-sovereign-agenda-card',
      urgent: sovereignAgendaAlert,
    });
  }
  if (promoEligible) {
    pathItems.push({
      text: 'Promotion eligible',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'career-assignment-section',
      urgent: true,
    });
  }
  if (state.pendingPromotionOffer) {
    pathItems.push({
      text: 'Promotion offer waiting',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'career-assignment-section',
    });
  }
  if (state.pendingCareerMilestoneId) {
    pathItems.push({
      text: 'Career milestone ready',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'career-assignment-section',
    });
  }
  if (espionageCritical) {
    pathItems.push({
      text: 'Espionage cover critical',
      targetTab: 'path',
      targetSubTab: 'fleet_covert',
      scrollTargetId: 'career-espionage-section',
      urgent: true,
    });
  }
  if (activeBounty > 0) {
    pathItems.push({
      text: 'Active bounty contract',
      targetTab: 'path',
      targetSubTab: 'missions',
      scrollTargetId: 'activities-bounty-guild-section',
      urgent: true,
    });
  }
  if (activeHeist > 0) {
    pathItems.push({
      text: 'Active heist operation',
      targetTab: 'path',
      targetSubTab: 'syndicate',
      urgent: true,
    });
  }
  if (activeRescue > 0) {
    pathItems.push({
      text: 'Rescue beacon active',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'beacon-command',
    });
  }
  if (urgentFrontline) {
    pathItems.push({
      text: 'Urgent frontline alert',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'frontlines',
      urgent: true,
    });
  }
  if (!state.prison && youthItems.length > 0) pathItems.push(...youthItems);

  const canSeeWarAlerts = state.age >= ADULT_AGE;
  const activeSiegesCount = canSeeWarAlerts ? (state.activeSieges ?? []).length : 0;
  const activeConquestCount = canSeeWarAlerts && saga.activeConquest ? 1 : 0;
  const openFlashpointsCount =
    state.age >= 13
      ? getCanonFlashpointsForCharacter(state, catalog).filter((fp) => fp.eligible && !fp.enacted)
          .length
      : 0;
  const galaxyCount = activeSiegesCount + activeConquestCount + openFlashpointsCount;
  const galaxyItems: TabBadgeItem[] = [];
  if (activeSiegesCount > 0) {
    galaxyItems.push({
      text: activeSiegesCount === 1 ? '1 active siege' : `${activeSiegesCount} active sieges`,
      targetTab: 'galaxy',
      targetSubTab: 'factions',
      scrollTargetId: 'factions-sieges',
      urgent: true,
    });
  }
  if (activeConquestCount > 0) {
    galaxyItems.push({
      text: 'Active planetary conquest',
      targetTab: 'galaxy',
      targetSubTab: 'factions',
      scrollTargetId: 'factions-sieges',
      urgent: true,
    });
  }
  if (openFlashpointsCount > 0) {
    galaxyItems.push({
      text:
        openFlashpointsCount === 1
          ? '1 canon flashpoint available'
          : `${openFlashpointsCount} canon flashpoints available`,
      targetTab: 'galaxy',
      targetSubTab: 'timeline',
      scrollTargetId: 'galaxy-canon-divergence',
    });
  }

  const companions = ensureLivingCompanionState(state);
  const questReadyCount = companions.roster.filter(
    (c) =>
      (!c.stageOneCompleted && c.loyalty >= 30) ||
      (c.stageOneCompleted && !c.stageTwoCompleted && c.loyalty >= 65)
  ).length;
  const prisonAlert = Boolean(state.prison);
  const hasIllness = Boolean(state.deepLife?.activeIllnesses.length);
  const medicalAlert = Boolean(state.activeInjury || state.stats.health < 75 || hasIllness);
  const selfCount = prisonAlert ? 1 : Number(medicalAlert) + questReadyCount;
  const selfItems: TabBadgeItem[] = [];
  if (prisonAlert) {
    const yrs = state.prison?.yearsRemaining;
    selfItems.push({
      text: typeof yrs === 'number' ? `Incarcerated (${yrs} yr left)` : 'Detained in prison',
      targetTab: 'self',
      targetSubTab: 'cell',
      scrollTargetId: 'life-prison',
      urgent: true,
    });
  } else {
    if (medicalAlert) {
      const illnessOnly = hasIllness && !state.activeInjury && state.stats.health >= 75;
      const medText =
        state.activeInjury && hasIllness
          ? 'Injury & illness need treatment'
          : state.activeInjury
            ? 'Active injury needs treatment'
            : hasIllness
              ? 'Active illness needs treatment'
              : 'Low health (below 75)';
      selfItems.push({
        text: medText,
        targetTab: 'self',
        targetSubTab: 'living',
        scrollTargetId: illnessOnly ? 'deep-life-wellness' : 'medbay-recovery-panel',
        urgent: true,
      });
    }
    if (questReadyCount > 0) {
      selfItems.push({
        text: questReadyCount === 1 ? '1 companion quest ready' : `${questReadyCount} companion quests ready`,
        targetTab: 'self',
        targetSubTab: 'family',
        scrollTargetId: 'life-living-companions',
      });
    }
  }

  return {
    chronicle: buildBadge(
      'chronicle',
      chronicleCount,
      chronicleAlert,
      unreadEventNotice ? 'New' : chronicleCount > 0 ? String(chronicleCount) : null,
      chronicleItems
    ),
    self: buildBadge(
      'self',
      selfCount,
      prisonAlert || medicalAlert,
      prisonAlert ? 'Cell' : selfCount > 0 ? String(selfCount) : null,
      selfItems
    ),
    path: buildBadge(
      'path',
      pathCount,
      espionageCritical ||
        promoEligible ||
        activeBounty > 0 ||
        activeHeist > 0 ||
        sovereignAgendaAlert,
      promoEligible ? 'Rank' : pathCount > 0 ? String(pathCount) : null,
      pathItems
    ),
    galaxy: buildBadge(
      'galaxy',
      galaxyCount,
      activeSiegesCount > 0 || activeConquestCount > 0,
      galaxyCount > 0 ? String(galaxyCount) : null,
      galaxyItems
    ),
    assets: buildBadge(
      'assets',
      assetCount,
      assetAlerts > 0,
      assetCount ? String(assetCount) : null,
      assetItems
    ),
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

export const TAB_SWIPE_IGNORE_SELECTOR =
  'input, select, textarea, pre, canvas, svg, [data-no-swipe], [role="tablist"], [role="slider"], .overflow-x-auto';

export function shouldIgnoreTabSwipeTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  type SwipeCheckEl = {
    closest?: (sel: string) => Element | null;
    parentElement?: Element | null;
    tagName?: string;
    getAttribute?: (name: string) => string | null;
    classList?: { contains?: (cls: string) => boolean };
    scrollWidth?: number;
    clientWidth?: number;
  };
  let current: SwipeCheckEl | null = target as SwipeCheckEl;
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (typeof current.closest !== 'function') return false;
    const matched = current.closest(TAB_SWIPE_IGNORE_SELECTOR) as SwipeCheckEl | null;
    if (!matched) return false;
    // Allow swiping across decorative icons (Lucide <svg aria-hidden="true">)
    const isDecorativeSvg =
      typeof matched.tagName === 'string' &&
      matched.tagName.toLowerCase() === 'svg' &&
      typeof matched.getAttribute === 'function' &&
      matched.getAttribute('aria-hidden') === 'true';
    if (isDecorativeSvg) {
      current = (matched.parentElement as SwipeCheckEl | null) ?? null;
      continue;
    }
    // Only block .overflow-x-auto if the container actually overflows horizontally
    const isNonOverflowingScrollBox =
      typeof matched.scrollWidth === 'number' &&
      typeof matched.clientWidth === 'number' &&
      typeof matched.classList?.contains === 'function' &&
      matched.classList.contains('overflow-x-auto') &&
      matched.scrollWidth <= matched.clientWidth + 4;
    if (isNonOverflowingScrollBox) {
      current = (matched.parentElement as SwipeCheckEl | null) ?? null;
      continue;
    }
    return true;
  }
  return false;
}

export function detectHorizontalSwipe(
  dx: number,
  dy: number,
  elapsedMs: number
): 'next' | 'prev' | null {
  if (elapsedMs > 800) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < 48) return null;
  if (absX <= absY * 1.3) return null;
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
