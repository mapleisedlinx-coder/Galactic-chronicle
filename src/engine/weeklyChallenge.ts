import { BASE_CATALOG } from './catalog';
import { getOriginTraits } from './origins';
import type {
  CharacterState,
  GameCatalog,
  ScenarioDef,
  ScenarioGoalDef,
} from './types';

export const WEEKLY_CHALLENGE_RECORDS_STORAGE_KEY = 'gc_weekly_challenge_records_v1';

export interface WeeklyChallengeMutator {
  id: string;
  label: string;
  effectText: string;
  startingCreditsOverride?: number;
  forceSensitiveOverride?: boolean;
  startingHeatDelta?: number;
  startingRepBonus?: number;
}

export interface WeeklySeededChallenge {
  weekId: string;
  seedCode: string;
  dateWindowLabel: string;
  title: string;
  subtitle: string;
  briefing: string;
  eraId: string;
  eraName: string;
  speciesId: string;
  speciesName: string;
  factionId: string;
  factionName: string;
  homeworld: string;
  originId: ScenarioDef['originId'];
  originName: string;
  startingAge: number;
  mutators: WeeklyChallengeMutator[];
  goals: ScenarioGoalDef[];
  scenarioDef: ScenarioDef;
}

export interface WeeklyChallengeCompletionRecord {
  weekId: string;
  title: string;
  completedGoals: number;
  totalGoals: number;
  completed: boolean;
  bestLegacyScore: number;
  characterName: string;
  updatedAt: string;
}

/**
 * Computes UTC ISO week key (`YYYY-Www`) and human-readable week span.
 */
export function getIsoWeekDescriptor(dateInput: Date = new Date()): {
  weekId: string;
  dateWindowLabel: string;
} {
  const utc = new Date(
    Date.UTC(dateInput.getUTCFullYear(), dateInput.getUTCMonth(), dateInput.getUTCDate())
  );
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const isoYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  const weekStr = String(weekNo).padStart(2, '0');

  const monday = new Date(
    Date.UTC(dateInput.getUTCFullYear(), dateInput.getUTCMonth(), dateInput.getUTCDate())
  );
  const rawDay = monday.getUTCDay() || 7;
  monday.setUTCDate(monday.getUTCDate() - (rawDay - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

  return {
    weekId: `${isoYear}-W${weekStr}`,
    dateWindowLabel: `${fmt(monday)} – ${fmt(sunday)}, ${isoYear}`,
  };
}

/**
 * Converts a `YYYY-Www` string (or `weekly_YYYY-Www` scenario id) back to a UTC date
 * inside that ISO week so any saved/imported weekly scenario reconstructs deterministically.
 */
export function dateFromIsoWeekId(weekOrScenarioId: string): Date | null {
  const match = weekOrScenarioId.match(/(?:weekly_)?(\d{4})-W(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) {
    return null;
  }
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));
  const target = new Date(week1Monday);
  target.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);
  return target;
}

function hashSeedToUint32(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seedInt: number): () => number {
  let a = seedInt >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MUTATOR_POOL: WeeklyChallengeMutator[] = [
  {
    id: 'rim_austerity',
    label: 'Outer Rim Austerity',
    effectText: 'Begin with 450 credits and build your name from the dirt up.',
    startingCreditsOverride: 450,
  },
  {
    id: 'force_echo',
    label: 'Vergence Awakening',
    effectText: 'Force sensitivity awakened at launch (+midichlorian resonance).',
    forceSensitiveOverride: true,
  },
  {
    id: 'sector_patronage',
    label: 'House Patronage',
    effectText: 'Begin with +20 Faction Standing and 3,500 stipend credits.',
    startingCreditsOverride: 3500,
    startingRepBonus: 20,
  },
  {
    id: 'marked_ledger',
    label: 'Syndicate Bounty Ledger',
    effectText: 'Start flagged with +15 Galactic Heat across regional spaceports.',
    startingHeatDelta: 15,
  },
  {
    id: 'charter_seed',
    label: 'Merchant Guild Charter',
    effectText: 'Begin with 6,000 commercial seed credits ready for trade.',
    startingCreditsOverride: 6000,
  },
];

const CHALLENGE_PREFIXES = [
  'Shadow Over',
  'Crucible of',
  'Gamble at',
  'Ascension on',
  'Reckoning of',
  'Starlight Over',
];

function computeRankTierQuick(state: CharacterState): number {
  const historyMaxTier = (state.careerHistory ?? []).reduce(
    (max, entry) => Math.max(max, entry.rankTier ?? 1),
    1
  );
  return Math.max(1, historyMaxTier, state.highestRankTier ?? 1);
}

export function computeChallengeLegacyScoreEstimate(state: CharacterState): number {
  let score = 0;
  score += Math.floor(Math.max(state.peakCredits, state.credits) / 2500);
  score += (state.unlockedRibbonIds?.length ?? 0) * 120;
  score += (state.unlockedMilestoneIds?.length ?? 0) * 150;
  score += (state.completedEducationIds?.length ?? 0) * 80;
  score += (state.ownedStarshipIds?.length ?? 0) * 60;
  score += (state.ownedAssetIds?.length ?? 0) * 40;
  score += (state.generation ?? 1) * 100;
  score += (state.completedStoryArcIds?.length ?? 0) * 180;
  return score;
}

/**
 * Generates a deterministic Star Wars Weekly Seeded Challenge valid across all 15 eras.
 */
export function generateWeeklySeededChallenge(
  catalog: GameCatalog = BASE_CATALOG,
  dateInput: Date = new Date()
): WeeklySeededChallenge {
  const { weekId, dateWindowLabel } = getIsoWeekDescriptor(dateInput);
  const seedCode = `GC-${weekId}`;
  const rng = createMulberry32(hashSeedToUint32(seedCode));
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)] ?? arr[0];

  const era = pick(catalog.eras);
  const eraActiveSet = new Set(era?.activeFactions ?? []);
  const eraFactions = era
    ? catalog.factions.filter((f) => eraActiveSet.has(f.id) && f.eras.includes(era.id))
    : catalog.factions;
  const faction = pick(eraFactions.length > 0 ? eraFactions : catalog.factions);
  const speciesPool = era?.speciesPool?.length ? era.speciesPool : catalog.eras[0]?.speciesPool ?? [];
  const species = pick(speciesPool);
  const homeworldCandidates =
    species?.homeworlds?.length ? species.homeworlds : catalog.planets.map((p) => p.name);
  const homeworld = pick(homeworldCandidates) ?? 'Coruscant';
  const origins = getOriginTraits();
  const origin = pick(origins);

  const mutA = pick(MUTATOR_POOL);
  const remainingMutators = MUTATOR_POOL.filter((m) => m.id !== mutA.id);
  const mutB = pick(remainingMutators);
  const mutators = [mutA, mutB];

  const rankTarget = 4 + Math.floor(rng() * 4); // Tier 4..7
  const creditTarget = [25000, 50000, 85000][Math.floor(rng() * 3)] ?? 50000;
  const legacyTarget = 180 + Math.floor(rng() * 4) * 40;

  const goals: ScenarioGoalDef[] = [
    {
      id: 'wk_rank',
      label: `Reach Career Command Tier ${rankTarget}+`,
      type: 'min_rank_tier',
      target: rankTarget,
    },
    {
      id: 'wk_credits',
      label: `Accumulate ${creditTarget.toLocaleString()} Credits`,
      type: 'credits',
      target: creditTarget,
    },
    {
      id: 'wk_legacy',
      label: `Score ${legacyTarget}+ Dynasty Legacy Points`,
      type: 'min_legacy_score',
      target: legacyTarget,
    },
  ];

  const titlePrefix = pick(CHALLENGE_PREFIXES);
  const title = `${titlePrefix} ${homeworld}`;
  const subtitle = `${weekId} Weekly Seed · ${era?.name ?? 'Galactic Era'}`;
  const briefing = `Weekly seeded Star Wars challenge (${seedCode}). Begin at age 17 as a ${species?.name ?? 'Human'} (${origin?.name ?? 'Frontier Native'}) aligned with ${faction?.shortName ?? faction?.name ?? 'Independent Space'} on ${homeworld} during ${era?.name ?? 'the Republic'}.`;

  const scenarioId = `weekly_${weekId}`;
  const scenarioDef: ScenarioDef = {
    id: scenarioId,
    title,
    subtitle,
    briefing,
    eraId: era?.id ?? 'clone_wars',
    startingYear: era?.startYear ?? -22,
    speciesId: species?.id ?? 'human',
    factionId: faction?.id ?? 'galactic_republic',
    homeworld,
    originId: origin?.id ?? 'frontier_homestead',
    startingAge: 17,
    startingCredits: mutB.startingCreditsOverride ?? mutA.startingCreditsOverride ?? 2000,
    forceSensitive: mutators.some((m) => Boolean(m.forceSensitiveOverride)),
    difficulty: rankTarget >= 6 ? 'Hard' : 'Standard',
    goals,
  };

  return {
    weekId,
    seedCode,
    dateWindowLabel,
    title,
    subtitle,
    briefing,
    eraId: scenarioDef.eraId,
    eraName: era?.name ?? scenarioDef.eraId,
    speciesId: scenarioDef.speciesId,
    speciesName: species?.name ?? scenarioDef.speciesId,
    factionId: scenarioDef.factionId,
    factionName: faction?.name ?? scenarioDef.factionId,
    homeworld: scenarioDef.homeworld,
    originId: scenarioDef.originId,
    originName: origin?.name ?? scenarioDef.originId,
    startingAge: scenarioDef.startingAge,
    mutators,
    goals,
    scenarioDef,
  };
}

export function getWeeklyChallengeByScenarioId(
  scenarioId: string | null | undefined,
  catalog: GameCatalog = BASE_CATALOG
): WeeklySeededChallenge | null {
  if (!scenarioId || !scenarioId.startsWith('weekly_')) return null;
  const d = dateFromIsoWeekId(scenarioId);
  if (!d) return null;
  return generateWeeklySeededChallenge(catalog, d);
}

export function evaluateWeeklyGoalsForState(
  state: CharacterState,
  challenge: WeeklySeededChallenge,
  legacyScoreOverride?: number
): { completedGoalIds: string[]; completed: boolean } {
  const rankTier = computeRankTierQuick(state);
  const legacyScore = legacyScoreOverride ?? computeChallengeLegacyScoreEstimate(state);
  const completedGoalIds: string[] = [];

  for (const goal of challenge.goals) {
    if (goal.type === 'min_rank_tier' && rankTier >= goal.target) {
      completedGoalIds.push(goal.id);
    } else if (goal.type === 'credits' && Math.max(state.credits, state.peakCredits) >= goal.target) {
      completedGoalIds.push(goal.id);
    } else if (goal.type === 'min_legacy_score' && legacyScore >= goal.target) {
      completedGoalIds.push(goal.id);
    }
  }

  return {
    completedGoalIds,
    completed: completedGoalIds.length === challenge.goals.length,
  };
}

export function loadWeeklyChallengeRecords(): Record<string, WeeklyChallengeCompletionRecord> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(WEEKLY_CHALLENGE_RECORDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, WeeklyChallengeCompletionRecord>;
  } catch {
    return {};
  }
}

export function saveWeeklyChallengeRecord(
  record: WeeklyChallengeCompletionRecord
): Record<string, WeeklyChallengeCompletionRecord> {
  const existing = loadWeeklyChallengeRecords();
  const prev = existing[record.weekId];
  const merged: WeeklyChallengeCompletionRecord = {
    ...record,
    completed: Boolean(prev?.completed || record.completed),
    completedGoals: Math.max(prev?.completedGoals ?? 0, record.completedGoals),
    bestLegacyScore: Math.max(prev?.bestLegacyScore ?? 0, record.bestLegacyScore),
  };
  const next = { ...existing, [record.weekId]: merged };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEEKLY_CHALLENGE_RECORDS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage access errors
  }
  return next;
}
