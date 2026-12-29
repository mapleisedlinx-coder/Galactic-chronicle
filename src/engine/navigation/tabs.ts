import { AGE_GATES } from '../ageAndRoleGates';
import type { CharacterState } from '../types';
import { isActiveJediYoungling } from '../jediYounglingRecruitment';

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
  visiblePrimaryTabs?: PrimaryTabId[];
  visibleSelfSubTabs: Array<
    'family_daily' | 'travel_fleet' | 'trade_market' | 'gear_force_crime' | 'fame_legacy'
  >;
  visiblePathModes: Array<'career' | 'ops'>;
  visibleGalaxySubTabs: Array<'factions' | 'galaxy_sieges' | 'canon_arcs' | 'sovereignty'>;
  nextUnlockAge: number | null;
  nextUnlockSummary: string | null;
}

/**
 * Progressively reveals primary navigation tabs as a character grows:
 * - Imprisoned: Cell (self) + Chronicle
 * - Ages 0–5: My Life, Grow/Temple, Chronicle (Assets & Galaxy auto-hidden)
 * - Ages 6–12: Adds Assets (Gear/Keepsakes); Galaxy auto-hidden until Age 13+
 * - Ages 13+ or showAllUnlocked: All five primary tabs
 */
export function getVisiblePrimaryTabs(
  state: CharacterState,
  showAllUnlocked = false
): PrimaryTabId[] {
  if (showAllUnlocked) {
    return [...PRIMARY_TAB_ORDER];
  }
  if (state.prison) {
    return ['self', 'chronicle'];
  }
  if (state.age <= 5) {
    return ['self', 'path', 'chronicle'];
  }
  if (state.age <= 12) {
    return ['self', 'path', 'assets', 'chronicle'];
  }
  return [...PRIMARY_TAB_ORDER];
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
    nextUnlockAge = age < AGE_GATES.SOLO_TRAVEL ? AGE_GATES.SOLO_TRAVEL : 17;
    nextUnlockSummary = age < AGE_GATES.SOLO_TRAVEL ? `Age ${AGE_GATES.SOLO_TRAVEL} unlocks solo travel and starship quarters` : 'More career and faction menus open at Age 17; individual age requirements still apply';
  }

  const isYouth = age <= 16;

  const visiblePrimaryTabs = getVisiblePrimaryTabs(state, showAllUnlocked);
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
      visiblePrimaryTabs,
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
      visiblePrimaryTabs,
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
      visiblePrimaryTabs,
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
    visiblePrimaryTabs,
    visibleSelfSubTabs: isIncarcerated
      ? ['gear_force_crime', 'family_daily']
      : ['family_daily', 'gear_force_crime', 'trade_market', ...(age >= AGE_GATES.SOLO_TRAVEL ? ['travel_fleet' as const] : []), 'fame_legacy'],
    visiblePathModes: ['ops', 'career'],
    visibleGalaxySubTabs: ['factions', 'galaxy_sieges', 'canon_arcs'],
    nextUnlockAge,
    nextUnlockSummary,
  };
}
