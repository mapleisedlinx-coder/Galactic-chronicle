import historicalThreadsJson from '../data/historical_threads.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import {
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
  getDecisionImpactScope,
} from './livingHistory';
import type {
  CharacterState,
  DecisionRippleScope,
  DivergenceCausalThread,
  DivergenceForkChoice,
  DivergenceInputSource,
  DivergenceThreadCategory,
  DivergenceThreadId,
  EventData,
  GameCatalog,
  HoloNetNewsItem,
  ReactiveDivergenceRipple,
  ReactiveDivergenceState,
} from './types';

export const PERSONAL_THREAD_PRESSURE_CAP = 35;

export interface ReactiveDivergenceGateSummary {
  alive: boolean;
  inPrison: boolean;
  age: number;
  rankTier: number;
  scope: DecisionRippleScope;
  scopeLabel: string;
  canConsultOracle: boolean;
  canSteerSectorThreads: boolean;
  canStabilizeFork: boolean;
  canEnactCanonFork: boolean;
  eraDivergenceReady: boolean;
  eraReadinessSummary: string;
  authorityNotice: string;
}

export interface DivergenceThreadCategoryMeta {
  id: DivergenceThreadCategory;
  label: string;
  fullLabel: string;
  description: string;
}

export interface DivergenceThreadMeta {
  id: DivergenceThreadId;
  category: DivergenceThreadCategory;
  label: string;
  domainSummary: string;
  fractureTitle: string;
  fractureSummary: string;
  stabilizeTitle: string;
  stabilizeSummary: string;
  compromiseTitle: string;
  compromiseSummary: string;
  branchName: string;
  accentHex: string;
  counterThreadId: DivergenceThreadId;
  counterWarning: string;
  quickPrompt: string;
  keywords: string[];
}

interface HistoricalThreadsCatalog {
  categories: DivergenceThreadCategoryMeta[];
  threads: DivergenceThreadMeta[];
}

const HISTORICAL_THREADS_CATALOG = historicalThreadsJson as unknown as HistoricalThreadsCatalog;

export const DIVERGENCE_THREAD_CATEGORIES: DivergenceThreadCategoryMeta[] =
  HISTORICAL_THREADS_CATALOG.categories;

export const DIVERGENCE_THREAD_META: DivergenceThreadMeta[] =
  HISTORICAL_THREADS_CATALOG.threads;

export function getThreadCategoryForId(id: DivergenceThreadId): DivergenceThreadCategory {
  return (
    DIVERGENCE_THREAD_META.find((t) => t.id === id)?.category ?? 'state'
  );
}

export function filterThreadsByCategory(
  threads: DivergenceCausalThread[],
  category: DivergenceThreadCategory | 'all'
): DivergenceCausalThread[] {
  if (category === 'all') return threads;
  return threads.filter((t) => getThreadCategoryForId(t.id) === category);
}

export function getThreadCategoryCounts(
  threads: DivergenceCausalThread[]
): Record<DivergenceThreadCategory | 'all', number> {
  const counts: Record<DivergenceThreadCategory | 'all', number> = {
    all: threads.length,
    force: 0,
    state: 0,
    commerce: 0,
    frontier: 0,
  };
  for (const t of threads) {
    const cat = getThreadCategoryForId(t.id);
    counts[cat] = (counts[cat] ?? 0) + 1;
  }
  return counts;
}

/**
 * Selects up to `limit` top active historical threads for pinning on mobile:
 * 1) Fork-ready (progress >= 65% and not yet forked) first
 * 2) Highest resonance progress descending
 * 3) Stable tie-break preserving catalog order
 */
export function getPinnedActiveThreads(
  threads: DivergenceCausalThread[],
  limit = 3
): DivergenceCausalThread[] {
  return [...threads]
    .sort((a, b) => {
      const aReady = a.progress >= 65 && a.forkChoice === null ? 1 : 0;
      const bReady = b.progress >= 65 && b.forkChoice === null ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      if (b.progress !== a.progress) return b.progress - a.progress;
      const aForked = a.forkChoice ? 1 : 0;
      const bForked = b.forkChoice ? 1 : 0;
      return bForked - aForked;
    })
    .slice(0, Math.max(1, limit));
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getThreadMeta(id: DivergenceThreadId): DivergenceThreadMeta {
  return DIVERGENCE_THREAD_META.find((t) => t.id === id) ?? DIVERGENCE_THREAD_META[0];
}

function deriveThreadStage(
  progress: number,
  forkChoice: DivergenceForkChoice | null
): DivergenceCausalThread['stage'] {
  if (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise') return 'fractured';
  if (progress >= 65) return 'critical';
  if (progress >= 25) return 'simmering';
  return 'latent';
}

function deriveBranchTitle(
  threads: DivergenceCausalThread[],
  divergenceIndex: number,
  state: CharacterState
): string {
  const fractured = threads.find((t) => t.stage === 'fractured');
  if (fractured) {
    return getThreadMeta(fractured.id).branchName;
  }
  const strongest = [...threads].sort((a, b) => b.progress - a.progress)[0];
  if (divergenceIndex >= 40 && strongest && strongest.progress >= 30) {
    return `${getThreadMeta(strongest.id).branchName} (Forming)`;
  }
  if ((state.canonDivergences?.length ?? 0) > 0) {
    return `Divergent Nexus: ${state.canonDivergences![0].shortLabel}`;
  }
  return 'Prime Canon Trajectory';
}

export function getEffectiveDivergenceRankTier(
  state: CharacterState,
  catalog?: GameCatalog | null
): number {
  const activeJob = state.currentJobId
    ? catalog?.jobs.find((j) => j.id === state.currentJobId)
    : undefined;
  return clamp(Math.max(state.highestRankTier ?? 1, activeJob?.rankTier ?? 0), 0, 20);
}

export function getReactiveDivergenceGateSummary(
  state: CharacterState,
  catalog?: GameCatalog | null
): ReactiveDivergenceGateSummary {
  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  const scopeInfo = getDecisionImpactScope(rankTier);
  const alive = state.alive;
  const inPrison = Boolean(state.prison);
  const ageOk = state.age >= AGE_GATES.SENATE_FLOOR_POLITICS;
  const maxStat = Math.max(
    state.stats.intellect,
    state.stats.combat,
    state.stats.charisma,
    state.forceSensitive ? state.forceLevel : 0
  );
  const rep = state.factionRep?.[state.factionId] ?? 0;
  const eraDivergenceReady =
    alive &&
    !inPrison &&
    ageOk &&
    rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER &&
    maxStat >= 65 &&
    rep >= 35;

  let authorityNotice = scopeInfo.hint;
  if (!alive) {
    authorityNotice = 'Character is deceased. Timeline records remain archived for heirs.';
  } else if (inPrison) {
    authorityNotice = `Detained at ${state.prison?.facilityName || 'a detention facility'}. Timeline interventions locked until release.`;
  } else if (!ageOk) {
    authorityNotice = `Age ${state.age}/${AGE_GATES.SENATE_FLOOR_POLITICS}: Minors can browse archival threads, while active Chrono Oracle & Fork maneuvers unlock at Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`;
  } else if (rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER) {
    authorityNotice = `Personal Scope (Tier ${rankTier}): Lore Master runs local simulations (threads capped at ${PERSONAL_THREAD_PRESSURE_CAP}%). Reach Tier ${GALACTIC_SECTOR_IMPACT_MIN_TIER}+ for Sector Steering and Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ for Canon Forks.`;
  } else if (rankTier < GALACTIC_CANON_IMPACT_MIN_TIER) {
    authorityNotice = `Sector High Command (Tier ${rankTier}): Can steer threads to 100% and enact Stabilize Canon. Reach Apex Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to permanently fracture Galactic Canon.`;
  }

  return {
    alive,
    inPrison,
    age: state.age,
    rankTier,
    scope: scopeInfo.scope,
    scopeLabel: scopeInfo.label,
    canConsultOracle: alive && !inPrison && ageOk,
    canSteerSectorThreads: alive && !inPrison && ageOk && rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER,
    canStabilizeFork: alive && !inPrison && ageOk && rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER,
    canEnactCanonFork: alive && !inPrison && ageOk && rankTier >= GALACTIC_CANON_IMPACT_MIN_TIER,
    eraDivergenceReady,
    eraReadinessSummary: `Tier ${rankTier}/12 · Peak Stat ${maxStat}/65 · Standing ${rep}/35`,
    authorityNotice,
  };
}

export function ensureReactiveDivergenceState(state: CharacterState): ReactiveDivergenceState {
  const existing = state.divergenceEngine;
  const existingById = new Map((existing?.threads ?? []).map((t) => [t.id, t]));

  const threads: DivergenceCausalThread[] = DIVERGENCE_THREAD_META.map((meta) => {
    const prev = existingById.get(meta.id);
    const progress = clamp(Math.round(prev?.progress ?? 0), 0, 100);
    const forkChoice = prev?.forkChoice ?? null;
    return {
      id: meta.id,
      label: meta.label,
      domainSummary: meta.domainSummary,
      progress,
      stage: deriveThreadStage(progress, forkChoice),
      forkChoice,
      forkYear: prev?.forkYear ?? null,
      keynoteShift: prev?.keynoteShift ?? meta.domainSummary,
    };
  });

  const divergenceIndex = clamp(
    Math.round(
      existing?.divergenceIndex ??
        Math.min(100, (state.canonDivergences?.length ?? 0) * 18)
    ),
    0,
    100
  );

  return {
    divergenceIndex,
    timelineBranchTitle:
      existing?.timelineBranchTitle && existing.timelineBranchTitle.trim()
        ? existing.timelineBranchTitle
        : deriveBranchTitle(threads, divergenceIndex, state),
    threads,
    ripples: Array.isArray(existing?.ripples) ? existing.ripples : [],
    inputLog: Array.isArray(existing?.inputLog) ? existing.inputLog : [],
    lastAftermathYear: existing?.lastAftermathYear ?? null,
    aftermathCount: existing?.aftermathCount ?? 0,
  };
}

export function recordDivergenceInput(
  state: CharacterState,
  input: {
    source: DivergenceInputSource;
    threadId: DivergenceThreadId;
    secondaryThreadId?: DivergenceThreadId | null;
    pressureDelta?: number;
    divergenceDelta?: number;
    summary: string;
  },
  catalog?: GameCatalog | null
): CharacterState {
  if (!state.alive) return state;
  if (input.source === 'lore_master' && (state.prison || state.age < AGE_GATES.CANTINA_RUMOR)) {
    return state;
  }

  const current = ensureReactiveDivergenceState(state);
  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  const isPersonalOnly = rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER;
  const isLoreOrPulse = input.source === 'lore_master' || input.source === 'age_pulse';

  const rawPressure = clamp(Math.round(input.pressureDelta ?? 8), 1, 80);
  const pressure =
    isPersonalOnly && input.source === 'lore_master'
      ? Math.min(rawPressure, 8)
      : rawPressure;
  const threadMaxCap =
    isPersonalOnly && isLoreOrPulse ? PERSONAL_THREAD_PRESSURE_CAP : 100;

  const secondaryId =
    input.secondaryThreadId && input.secondaryThreadId !== input.threadId
      ? input.secondaryThreadId
      : null;
  const secondaryPressure = secondaryId ? Math.max(2, Math.round(pressure * 0.45)) : 0;
  const rawDivDelta = clamp(
    Math.round(input.divergenceDelta ?? Math.max(1, Math.round(pressure * 0.4))),
    0,
    30
  );
  const divDelta = isPersonalOnly && isLoreOrPulse ? 0 : rawDivDelta;

  const nextThreads: DivergenceCausalThread[] = current.threads.map((t) => {
    if (t.id === input.threadId) {
      const nextProgress =
        threadMaxCap < 100
          ? Math.max(t.progress, Math.min(threadMaxCap, t.progress + pressure))
          : clamp(t.progress + pressure, 0, 100);
      return {
        ...t,
        progress: nextProgress,
        stage: deriveThreadStage(nextProgress, t.forkChoice),
        keynoteShift: input.summary.slice(0, 180),
      };
    }
    if (secondaryId && t.id === secondaryId) {
      const nextProgress =
        threadMaxCap < 100
          ? Math.max(t.progress, Math.min(threadMaxCap, t.progress + secondaryPressure))
          : clamp(t.progress + secondaryPressure, 0, 100);
      return {
        ...t,
        progress: nextProgress,
        stage: deriveThreadStage(nextProgress, t.forkChoice),
        keynoteShift: `Butterfly ripple from ${getThreadMeta(input.threadId).label}: ${input.summary.slice(0, 130)}`,
      };
    }
    return t;
  });

  const baseSeq = current.inputLog.length + 1;
  const newEntries = [
    {
      id: `divin_${state.currentYear}_${baseSeq}`,
      year: state.currentYear,
      source: input.source,
      threadId: input.threadId,
      secondaryThreadId: secondaryId,
      pressureDelta: pressure,
      divergenceDelta: divDelta,
      summary: input.summary.slice(0, 220),
    },
  ];

  if (secondaryId) {
    newEntries.unshift({
      id: `divin_${state.currentYear}_${baseSeq}_sec`,
      year: state.currentYear,
      source: input.source,
      threadId: secondaryId,
      secondaryThreadId: input.threadId,
      pressureDelta: secondaryPressure,
      divergenceDelta: divDelta === 0 ? 0 : Math.max(1, Math.round(divDelta * 0.5)),
      summary: `Butterfly cascade: ${input.summary.slice(0, 180)}`,
    });
  }

  const nextDiv = clamp(current.divergenceIndex + divDelta, 0, 100);
  const nextBranch = deriveBranchTitle(nextThreads, nextDiv, state);

  const nextStateEngine: ReactiveDivergenceState = {
    ...current,
    divergenceIndex: nextDiv,
    timelineBranchTitle: nextBranch,
    threads: nextThreads,
    inputLog: [...newEntries, ...current.inputLog].slice(0, 60),
  };

  // Strict guard: only Tier 14+ (or an already-fractured canon/fork) may flip galacticState.timelineMode = 'divergent'
  const shouldBeDivergent =
    current.ripples.some((r) => r.forkChoice === 'fracture_open') ||
    (state.canonDivergences?.length ?? 0) > 0 ||
    (input.source !== 'age_pulse' &&
      rankTier >= GALACTIC_CANON_IMPACT_MIN_TIER &&
      nextDiv >= 65);

  const nextGalacticState =
    shouldBeDivergent && state.galacticState && state.galacticState.timelineMode !== 'divergent'
      ? {
          ...state.galacticState,
          timelineMode: 'divergent' as const,
          divergenceCount: Math.max(1, state.galacticState.divergenceCount ?? 0),
        }
      : state.galacticState;

  return {
    ...state,
    ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    divergenceEngine: nextStateEngine,
  };
}

export function enactReactiveDivergenceFork(
  state: CharacterState,
  catalog: GameCatalog,
  threadId: DivergenceThreadId,
  forkChoice: DivergenceForkChoice
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      message: `Cannot enact historical timeline forks while imprisoned at ${state.prison.facilityName || 'a detention facility'}.`,
    };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to enact historical timeline forks (currently Age ${state.age}).`,
    };
  }

  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  if (rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER) {
    return {
      state,
      success: false,
      message: `Personal Scope (Tier ${rankTier}): Requires Sector High Command Rank Tier ${GALACTIC_SECTOR_IMPACT_MIN_TIER}+ to stabilize sector threads, or Apex Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to fracture Galactic Canon.`,
    };
  }
  if (
    (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise') &&
    rankTier < GALACTIC_CANON_IMPACT_MIN_TIER
  ) {
    return {
      state,
      success: false,
      message: `Requires Apex Rank Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to permanently fracture Galactic Canon (Current: Tier ${rankTier}; Sector Command can enact Stabilize Canon).`,
    };
  }

  const current = ensureReactiveDivergenceState(state);
  const target = current.threads.find((t) => t.id === threadId);
  if (!target) {
    return { state, success: false, message: 'Unknown divergence causal thread.' };
  }
  if (target.progress < 65) {
    return {
      state,
      success: false,
      message: `${target.label} needs at least 65% causal pressure before enacting a historical fork (currently ${target.progress}%).`,
    };
  }
  if (target.forkChoice === forkChoice) {
    return {
      state,
      success: false,
      message: `${target.label} is already locked into that historical fork.`,
    };
  }

  const meta = getThreadMeta(threadId);
  const title =
    forkChoice === 'fracture_open'
      ? meta.fractureTitle
      : forkChoice === 'shadow_compromise'
        ? meta.compromiseTitle
        : meta.stabilizeTitle;
  const summary =
    forkChoice === 'fracture_open'
      ? meta.fractureSummary
      : forkChoice === 'shadow_compromise'
        ? meta.compromiseSummary
        : meta.stabilizeSummary;

  const ripple: ReactiveDivergenceRipple = {
    id: `rip_${threadId}_${state.currentYear}_${current.ripples.length + 1}`,
    threadId,
    forkChoice,
    title,
    summary,
    enactedYear: state.currentYear,
    enactedByGeneration: state.generation ?? 1,
    active: true,
  };

  const nextThreads = current.threads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          progress: forkChoice === 'stabilize_canon' ? Math.max(40, t.progress - 15) : 100,
          stage: deriveThreadStage(
            forkChoice === 'stabilize_canon' ? Math.max(40, t.progress - 15) : 100,
            forkChoice
          ),
          forkChoice,
          forkYear: state.currentYear,
          keynoteShift: summary,
        }
      : t
  );

  const divBoost = forkChoice === 'fracture_open' ? 16 : forkChoice === 'shadow_compromise' ? 10 : -8;
  const nextDiv = clamp(current.divergenceIndex + divBoost, 0, 100);
  const nextRipples = [ripple, ...current.ripples].slice(0, 24);
  const nextBranch = deriveBranchTitle(nextThreads, nextDiv, state);

  const era = catalog.eras.find((e) => e.id === state.eraId);
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const breakingNews: HoloNetNewsItem = {
    id: `hn_fork_${threadId}_${state.currentYear}`,
    year: state.currentYear,
    eraId: state.eraId,
    category: 'politics',
    headline: `TIMELINE FORK: ${title} (${state.name})`,
    summary: `${summary} [${era?.name ?? state.eraId}]`,
    bureau: `${planet?.name ?? state.homeworld} Chrono-Dispatch`,
    planetId: state.currentPlanetId,
    planetName: planet?.name ?? state.homeworld,
    relatedLoreId: threadId,
  };

  const nextGalacticState =
    state.galacticState && (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise')
      ? {
          ...state.galacticState,
          timelineMode: 'divergent' as const,
          divergenceCount: (state.galacticState.divergenceCount ?? 0) + 1,
        }
      : state.galacticState;

  const existingLoreMaster = state.localLoreMaster ?? {
    transcripts: [],
    chroniclePlateSeeds: [],
    lastConsultedYear: null,
  };

  const nextState: CharacterState = {
    ...state,
    ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 6, 0, 100),
      charisma: clamp(state.stats.charisma + (forkChoice === 'stabilize_canon' ? 1 : 2), 0, 100),
    },
    divergenceEngine: {
      ...current,
      divergenceIndex: nextDiv,
      timelineBranchTitle: nextBranch,
      threads: nextThreads,
      ripples: nextRipples,
    },
    localLoreMaster: {
      ...existingLoreMaster,
      chroniclePlateSeeds: [
        `FORK ENACTED: ${title} (${meta.label})`,
        ...existingLoreMaster.chroniclePlateSeeds,
      ].slice(0, 20),
    },
    holoNetNews: [breakingNews, ...(state.holoNetNews ?? [])].slice(0, 28),
    chronicle: [
      {
        id: makeMonotonicChronicleId('div_fork', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Divergence Fork Enacted: ${title}`,
        body: `${summary} (Causal Thread: ${meta.label} · Timeline Index ${nextDiv}%)`,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  return {
    state: nextState,
    success: true,
    message: `Enacted "${title}" on ${meta.label}! Timeline Index is now ${nextDiv}%.`,
  };
}

export function advanceReactiveDivergenceOnAgeUp(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  if (!state.alive) return state;
  const current = ensureReactiveDivergenceState(state);

  // Determine the organic drift thread from current faction/role/era/stats
  let driftThread: DivergenceThreadId = 'rim_independence';
  if (state.factionId === 'jedi_order') {
    driftThread = state.stats.intellect >= 75 ? 'lost_jedi_archives' : 'order_survival';
  } else if (state.factionId === 'sith_empire') {
    driftThread = state.stats.intellect >= 75 ? 'forbidden_sith_archives' : 'sith_ascendancy';
  } else if (state.factionId === 'eternal_alliance') {
    driftThread = state.stats.intellect >= 72 ? 'ancient_fringe_enclaves' : 'force_mysticism';
  } else if (state.factionId === 'mandalorians') {
    driftThread = 'beskar_ascendancy';
  } else if (state.factionId === 'chiss_ascendancy') {
    driftThread = 'unknown_regions';
  } else if (state.factionId === 'corporate_sector_authority') {
    driftThread = 'corporate_hegemony';
  } else if (state.factionId === 'cis_separatists') {
    driftThread = state.stats.intellect >= 65 ? 'droid_liberation' : 'corporate_hegemony';
  } else if (
    state.factionId === 'galactic_empire' ||
    state.factionId === 'first_order'
  ) {
    driftThread =
      state.eraId === 'new_republic' || state.eraId === 'rise_of_first_order' || state.eraId === 'legacy_era'
        ? 'warlord_splinter_factions'
        : 'imperial_doctrine';
  } else if (state.factionId === 'bounty_hunters_guild') {
    driftThread = 'fringe_corsair_armadas';
  } else if (
    state.factionId === 'hutt_cartel' ||
    state.factionId === 'crimson_dawn' ||
    state.factionId === 'pyke_syndicate' ||
    state.factionId === 'black_sun'
  ) {
    driftThread = state.stats.combat >= 72 ? 'fringe_corsair_armadas' : 'syndicate_dominance';
  } else if (
    state.factionId === 'galactic_republic' &&
    state.eraId === 'clone_wars' &&
    Boolean(state.livingOverhaul?.militarySpecializationId)
  ) {
    driftThread = 'clone_emancipation';
  } else if (
    state.factionId === 'galactic_republic' ||
    state.factionId === 'new_republic'
  ) {
    driftThread = 'diplomatic_reform';
  } else if (state.factionId === 'independent_civilian' && state.stats.charisma >= 70) {
    driftThread = 'hapes_corellian_fringe';
  } else if (state.forceSensitive && Math.abs(state.forceAlignment) < 25) {
    driftThread = 'force_mysticism';
  }

  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  const pressure = state.age >= 18 && rankTier >= 4 ? 2 : 1;

  const stepped = recordDivergenceInput(
    state,
    {
      source: 'age_pulse',
      threadId: driftThread,
      pressureDelta: pressure,
      divergenceDelta: current.ripples.length > 0 && rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER ? 1 : 0,
      summary: `Annual faction currents nudged ${getThreadMeta(driftThread).label}.`,
    },
    catalog
  );

  // Active open fractures yield a modest timeline network stipend
  const openFractures = current.ripples.filter((r) => r.forkChoice === 'fracture_open').length;
  if (openFractures > 0) {
    const bonus = Math.min(4500, openFractures * 900);
    return {
      ...stepped,
      credits: stepped.credits + bonus,
      peakCredits: Math.max(stepped.peakCredits, stepped.credits + bonus),
    };
  }
  return stepped;
}

export function evaluateDivergenceAftermathEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): EventData | null {
  if (!state.alive || state.prison || state.age < 16) return null;
  const current = ensureReactiveDivergenceState(state);
  if (current.divergenceIndex < 25 && current.ripples.length === 0) return null;
  if (
    current.lastAftermathYear !== null &&
    state.currentYear - current.lastAftermathYear < 4
  ) {
    return null;
  }
  if (rng() > 0.35) return null;

  const latestDirective = state.localLoreMaster?.transcripts?.[0] ?? null;
  const preferredThread = latestDirective
    ? current.threads.find((t) => t.id === latestDirective.linkedThreadId)
    : undefined;
  const focusThread =
    preferredThread ??
    [...current.threads].sort((a, b) => b.progress - a.progress)[0] ??
    current.threads[0];
  const meta = getThreadMeta(focusThread.id);
  const era = catalog.eras.find((e) => e.id === state.eraId);

  const directiveEcho = latestDirective
    ? ` Envoys explicitly cite your ${latestDirective.speakerTitle} testimony ("${latestDirective.prompt.slice(0, 96)}${latestDirective.prompt.length > 96 ? '…' : ''}") as the catalyst.`
    : '';

  return {
    id: `proc_div_aftermath_${focusThread.id}_${state.currentYear}`,
    title: latestDirective
      ? `Lore Aftermath: ${meta.label}`
      : `Divergence Aftermath: ${meta.label}`,
    prompt: `Ripples from "${current.timelineBranchTitle}" (${current.divergenceIndex}% divergence) have destabilized local expectations in ${era?.name ?? state.eraId}.${directiveEcho} Sector delegates demand to know how you will steer this altered history.`,
    category: 'galactic',
    eras: [state.eraId],
    minAge: 16,
    maxAge: 120,
    weight: 10,
    unique: false,
    choices: [
      {
        id: 'div_aftermath_accelerate',
        label: latestDirective
          ? `Enforce Your ${meta.label} Directive (+Influence, +Stats)`
          : 'Accelerate the Divergent Thread (+Divergence, +Influence)',
        outcomeText: latestDirective
          ? `Your "${latestDirective.prompt.slice(0, 56)}" mandate rallied allied networks along ${meta.label} (+2,200 cr, +2 INT/CHA).`
          : `You doubled down on ${meta.label}, rallying sympathetic networks across the sector (+2,200 cr, +2 INT/CHA).`,
        effects: {
          credits: 2200,
          morale: 4,
          intellect: 2,
          charisma: 2,
        },
      },
      {
        id: 'div_aftermath_audit',
        label: 'Publish Measured Senate & HoloNet Dispatches (+Charisma, Stability)',
        outcomeText: `Your calibrated address eased panic across ${state.homeworld} while preserving strategic autonomy (+3 Charisma, +3 Morale).`,
        effects: {
          charisma: 3,
          morale: 3,
        },
      },
      {
        id: 'div_aftermath_covert',
        label: 'Broker Quiet Backchannel Concessions (+Credits, -Heat)',
        outcomeText: `Quiet deals with Rim brokers turned historical uncertainty into a +3,000 cr windfall.`,
        effects: {
          credits: 3000,
          intellect: 1,
        },
      },
    ],
  };
}

export function inheritDivergenceEngineForHeir(
  parentState: CharacterState
): ReactiveDivergenceState {
  const prev = ensureReactiveDivergenceState(parentState);
  const carriedDiv = clamp(Math.round(prev.divergenceIndex * 0.65), 0, 100);
  const nextThreads: DivergenceCausalThread[] = prev.threads.map((t) => ({
    ...t,
    progress:
      t.forkChoice === 'fracture_open'
        ? Math.max(45, Math.round(t.progress * 0.7))
        : Math.round(t.progress * 0.45),
    stage: deriveThreadStage(
      t.forkChoice === 'fracture_open'
        ? Math.max(45, Math.round(t.progress * 0.7))
        : Math.round(t.progress * 0.45),
      t.forkChoice
    ),
  }));

  return {
    divergenceIndex: carriedDiv,
    timelineBranchTitle: deriveBranchTitle(nextThreads, carriedDiv, parentState),
    threads: nextThreads,
    ripples: prev.ripples.map((r) => ({ ...r })),
    inputLog: prev.inputLog.slice(0, 20),
    lastAftermathYear: null,
    aftermathCount: prev.aftermathCount,
  };
}
