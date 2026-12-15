import historicalThreadsJson from '../data/historical_threads.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import {
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
  getDecisionImpactScope,
} from './livingHistory';
import type {
  ActiveDivergenceWorldEffects,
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
    promptedTurningPointYears:
      existing?.promptedTurningPointYears && typeof existing.promptedTurningPointYears === 'object'
        ? { ...existing.promptedTurningPointYears }
        : {},
    autoResolvedCount: existing?.autoResolvedCount ?? 0,
  };
}

export function computeActiveDivergenceWorldEffects(
  state: CharacterState
): ActiveDivergenceWorldEffects {
  const current = ensureReactiveDivergenceState(state);
  const activeRipples = current.ripples.filter((r) => r.active !== false);
  const openFractures = activeRipples.filter((r) => r.forkChoice === 'fracture_open');
  const compromises = activeRipples.filter((r) => r.forkChoice === 'shadow_compromise');
  const stabilized = activeRipples.filter((r) => r.forkChoice === 'stabilize_canon');

  const annualRippleDividend = Math.min(
    6000,
    openFractures.length * 900 + compromises.length * 550
  );

  let annualHeatDrift = 0;
  let stabilityAnnualDrift = 0;
  let repSwayBonus = 0;

  for (const r of activeRipples) {
    if (r.forkChoice === 'stabilize_canon') {
      stabilityAnnualDrift += 2;
      annualHeatDrift -= 1;
      repSwayBonus += 1;
    } else if (r.forkChoice === 'shadow_compromise') {
      repSwayBonus += 1;
    } else if (r.forkChoice === 'fracture_open') {
      if (
        r.threadId === 'diplomatic_reform' ||
        r.threadId === 'order_survival' ||
        r.threadId === 'clone_emancipation'
      ) {
        stabilityAnnualDrift += 1;
        annualHeatDrift -= 1;
        repSwayBonus += 2;
      } else if (
        r.threadId === 'syndicate_dominance' ||
        r.threadId === 'fringe_corsair_armadas' ||
        r.threadId === 'warlord_splinter_factions'
      ) {
        annualHeatDrift += 1;
        stabilityAnnualDrift -= 1;
        repSwayBonus += 1;
      } else {
        repSwayBonus += 1;
      }
    }
  }

  annualHeatDrift = clamp(annualHeatDrift, -4, 3);
  stabilityAnnualDrift = clamp(stabilityAnnualDrift, -3, 4);
  repSwayBonus = clamp(repSwayBonus, 0, 5);

  const activeModifiers: string[] = [];
  if (annualRippleDividend > 0) {
    activeModifiers.push(`+${annualRippleDividend.toLocaleString()} cr/yr Timeline Network Dividend`);
  }
  if (annualHeatDrift < 0) {
    activeModifiers.push(`${annualHeatDrift} Galactic Heat/yr (Institutional Stabilization)`);
  } else if (annualHeatDrift > 0) {
    activeModifiers.push(`+${annualHeatDrift} Galactic Heat/yr (Frontier Turbulence)`);
  }
  if (stabilityAnnualDrift > 0) {
    activeModifiers.push(`+${stabilityAnnualDrift} Galactic Stability/yr`);
  } else if (stabilityAnnualDrift < 0) {
    activeModifiers.push(`${stabilityAnnualDrift} Galactic Stability/yr (Era Upheaval)`);
  }
  if (repSwayBonus > 0) {
    activeModifiers.push(`+${repSwayBonus} Annual Faction Standing Sway`);
  }

  return {
    annualRippleDividend,
    annualHeatDrift,
    stabilityAnnualDrift,
    repSwayBonus,
    activeFractureCount: openFractures.length,
    activeCompromiseCount: compromises.length,
    activeStabilizedCount: stabilized.length,
    dominantBranchSummary: current.timelineBranchTitle,
    activeModifiers,
  };
}

export type GameplayDivergenceSignal =
  | {
      kind: 'election_win';
      officeTitle: string;
      tierNumber: number;
      regimeMode: string;
    }
  | {
      kind: 'legislation_enacted';
      lawTitle: string;
      lawKey?: string;
    }
  | {
      kind: 'conquest_victory';
      planetName: string;
      attackerFactionId: string;
    }
  | {
      kind: 'heist_complete';
      heistTitle: string;
      targetSyndicate: string;
      payout: number;
    }
  | {
      kind: 'darksaber_claimed';
    }
  | {
      kind: 'mandalorian_clan_rallied';
      clanName: string;
    }
  | {
      kind: 'force_milestone';
      actionLabel: string;
      alignmentTilt?: 'light' | 'dark' | 'neutral';
    }
  | {
      kind: 'career_milestone';
      title: string;
      rankTier: number;
      isPromotion?: boolean;
    }
  | {
      kind: 'story_event_choice';
      eventTitle: string;
      choiceLabel: string;
      category: string;
    };

export function inferDivergenceThreadForText(
  text: string,
  state: CharacterState
): DivergenceThreadId {
  const lower = text.toLowerCase();
  let bestId: DivergenceThreadId | null = null;
  let bestScore = 0;

  for (const meta of DIVERGENCE_THREAD_META) {
    let score = 0;
    for (const kw of meta.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.length >= 6 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = meta.id;
    }
  }
  if (bestId && bestScore >= 2) return bestId;

  // Fallback to current faction/alignment current
  if (state.factionId === 'jedi_order') return 'order_survival';
  if (state.factionId === 'sith_empire') return 'sith_ascendancy';
  if (state.factionId === 'mandalorians') return 'beskar_ascendancy';
  if (state.factionId === 'chiss_ascendancy') return 'unknown_regions';
  if (state.factionId === 'corporate_sector_authority') return 'corporate_hegemony';
  if (state.factionId === 'cis_separatists') return 'droid_liberation';
  if (state.factionId === 'galactic_empire' || state.factionId === 'first_order') {
    return state.eraId === 'new_republic' || state.eraId === 'rise_of_first_order' || state.eraId === 'legacy_era'
      ? 'warlord_splinter_factions'
      : 'imperial_doctrine';
  }
  if (
    state.factionId === 'hutt_cartel' ||
    state.factionId === 'crimson_dawn' ||
    state.factionId === 'pyke_syndicate' ||
    state.factionId === 'black_sun'
  ) {
    return 'syndicate_dominance';
  }
  if (state.factionId === 'bounty_hunters_guild') return 'fringe_corsair_armadas';
  if (state.factionId === 'galactic_republic' || state.factionId === 'new_republic') {
    return 'diplomatic_reform';
  }
  if (state.factionId === 'rebel_alliance' || state.factionId === 'resistance') {
    return 'rim_independence';
  }
  return state.forceSensitive ? 'force_mysticism' : 'rim_independence';
}

export function recordGameplayDivergenceSignal(
  state: CharacterState,
  signal: GameplayDivergenceSignal,
  catalog?: GameCatalog | null
): CharacterState {
  if (!state.alive || state.prison) return state;

  switch (signal.kind) {
    case 'election_win': {
      let threadId: DivergenceThreadId = 'diplomatic_reform';
      let secondaryThreadId: DivergenceThreadId | null = 'rim_independence';
      if (signal.regimeMode === 'authoritarian_lobbying') {
        threadId = 'imperial_doctrine';
        secondaryThreadId = 'warlord_splinter_factions';
      } else if (signal.regimeMode === 'syndicate_patronage') {
        threadId = 'syndicate_dominance';
        secondaryThreadId = 'corporate_hegemony';
      } else if (signal.regimeMode === 'council_convocation') {
        threadId =
          state.factionId === 'sith_empire'
            ? 'sith_ascendancy'
            : state.factionId === 'mandalorians'
              ? 'beskar_ascendancy'
              : 'order_survival';
        secondaryThreadId = 'force_mysticism';
      }
      const pressureDelta = clamp(8 + signal.tierNumber * 3, 10, 26);
      const divergenceDelta = clamp(2 + signal.tierNumber, 3, 9);
      return recordDivergenceInput(
        state,
        {
          source: 'election',
          threadId,
          secondaryThreadId,
          pressureDelta,
          divergenceDelta,
          summary: `Won Tier ${signal.tierNumber} election as ${signal.officeTitle}.`,
        },
        catalog
      );
    }

    case 'legislation_enacted': {
      const lower = `${signal.lawTitle} ${signal.lawKey ?? ''}`.toLowerCase();
      let threadId: DivergenceThreadId = 'diplomatic_reform';
      let secondaryThreadId: DivergenceThreadId | null = null;
      if (lower.includes('clone') || lower.includes('veteran') || lower.includes('emancipat')) {
        threadId = 'clone_emancipation';
        secondaryThreadId = 'diplomatic_reform';
      } else if (lower.includes('droid') || lower.includes('automaton')) {
        threadId = 'droid_liberation';
        secondaryThreadId = 'corporate_hegemony';
      } else if (
        lower.includes('security') ||
        lower.includes('emergency') ||
        lower.includes('defense') ||
        lower.includes('military') ||
        lower.includes('naval') ||
        lower.includes('central')
      ) {
        threadId = 'imperial_doctrine';
        secondaryThreadId = 'diplomatic_reform';
      } else if (
        lower.includes('trade') ||
        lower.includes('tariff') ||
        lower.includes('bank') ||
        lower.includes('guild') ||
        lower.includes('commerce') ||
        lower.includes('tax')
      ) {
        threadId = 'corporate_hegemony';
        secondaryThreadId = 'diplomatic_reform';
      } else if (lower.includes('rim') || lower.includes('frontier') || lower.includes('autonom')) {
        threadId = 'rim_independence';
        secondaryThreadId = 'diplomatic_reform';
      } else if (lower.includes('jedi') || lower.includes('temple') || lower.includes('force')) {
        threadId = 'order_survival';
        secondaryThreadId = 'diplomatic_reform';
      }
      return recordDivergenceInput(
        state,
        {
          source: 'legislation',
          threadId,
          secondaryThreadId,
          pressureDelta: 12,
          divergenceDelta: 5,
          summary: `Enacted galactic statute: ${signal.lawTitle}.`,
        },
        catalog
      );
    }

    case 'conquest_victory': {
      let threadId: DivergenceThreadId = 'warlord_splinter_factions';
      let secondaryThreadId: DivergenceThreadId | null = 'rim_independence';
      if (signal.attackerFactionId === 'mandalorians') {
        threadId = 'beskar_ascendancy';
      } else if (
        signal.attackerFactionId === 'galactic_empire' ||
        signal.attackerFactionId === 'first_order'
      ) {
        threadId = 'imperial_doctrine';
      } else if (
        signal.attackerFactionId === 'rebel_alliance' ||
        signal.attackerFactionId === 'new_republic' ||
        signal.attackerFactionId === 'resistance'
      ) {
        threadId = 'rim_independence';
        secondaryThreadId = 'diplomatic_reform';
      } else if (
        signal.attackerFactionId === 'hutt_cartel' ||
        signal.attackerFactionId === 'black_sun' ||
        signal.attackerFactionId === 'crimson_dawn' ||
        signal.attackerFactionId === 'pyke_syndicate'
      ) {
        threadId = 'syndicate_dominance';
      } else if (signal.attackerFactionId === 'sith_empire') {
        threadId = 'sith_ascendancy';
      }
      return recordDivergenceInput(
        state,
        {
          source: 'conquest',
          threadId,
          secondaryThreadId,
          pressureDelta: 16,
          divergenceDelta: 7,
          summary: `Conquered ${signal.planetName}, shifting planetary control.`,
        },
        catalog
      );
    }

    case 'heist_complete':
      return recordDivergenceInput(
        state,
        {
          source: 'heist',
          threadId: 'syndicate_dominance',
          secondaryThreadId: 'fringe_corsair_armadas',
          pressureDelta: 12,
          divergenceDelta: 4,
          summary: `Executed "${signal.heistTitle}" against ${signal.targetSyndicate} (${signal.payout.toLocaleString()} cr).`,
        },
        catalog
      );

    case 'darksaber_claimed':
      return recordDivergenceInput(
        state,
        {
          source: 'career',
          threadId: 'beskar_ascendancy',
          secondaryThreadId: 'rim_independence',
          pressureDelta: 22,
          divergenceDelta: 9,
          summary: "Claimed the Darksaber in Trial by Combat as Mand'alor.",
        },
        catalog
      );

    case 'mandalorian_clan_rallied':
      return recordDivergenceInput(
        state,
        {
          source: 'career',
          threadId: 'beskar_ascendancy',
          secondaryThreadId: null,
          pressureDelta: 10,
          divergenceDelta: 4,
          summary: `Rallied ${signal.clanName} under the Mandalorian banner.`,
        },
        catalog
      );

    case 'force_milestone': {
      const tilt =
        signal.alignmentTilt ??
        (state.forceAlignment >= 20
          ? 'light'
          : state.forceAlignment <= -20
            ? 'dark'
            : 'neutral');
      const threadId: DivergenceThreadId =
        tilt === 'light'
          ? 'order_survival'
          : tilt === 'dark'
            ? 'sith_ascendancy'
            : 'force_mysticism';
      const secondaryThreadId: DivergenceThreadId =
        tilt === 'light'
          ? 'lost_jedi_archives'
          : tilt === 'dark'
            ? 'forbidden_sith_archives'
            : 'ancient_fringe_enclaves';
      return recordDivergenceInput(
        state,
        {
          source: 'force_trial',
          threadId,
          secondaryThreadId,
          pressureDelta: 11,
          divergenceDelta: 4,
          summary: `Force milestone achieved: ${signal.actionLabel}.`,
        },
        catalog
      );
    }

    case 'career_milestone': {
      if (signal.rankTier < 4 && !signal.isPromotion) return state;
      const threadId = inferDivergenceThreadForText(signal.title, state);
      const pressureDelta = signal.isPromotion
        ? clamp(5 + Math.floor(signal.rankTier / 2), 6, 14)
        : clamp(4 + Math.floor(signal.rankTier / 3), 5, 10);
      return recordDivergenceInput(
        state,
        {
          source: 'career',
          threadId,
          pressureDelta,
          divergenceDelta: signal.rankTier >= 8 ? 3 : 1,
          summary: signal.isPromotion
            ? `Promoted to Tier ${signal.rankTier}: ${signal.title}.`
            : `Completed high-stakes operation as ${signal.title}.`,
        },
        catalog
      );
    }

    case 'story_event_choice': {
      if (signal.category !== 'galactic' && signal.category !== 'faction') {
        return state;
      }
      const threadId = inferDivergenceThreadForText(
        `${signal.eventTitle} ${signal.choiceLabel}`,
        state
      );
      return recordDivergenceInput(
        state,
        {
          source: 'event',
          threadId,
          pressureDelta: 6,
          divergenceDelta: 2,
          summary: `Decision in "${signal.eventTitle}": ${signal.choiceLabel.slice(0, 90)}.`,
        },
        catalog
      );
    }
  }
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

  let stepped = recordDivergenceInput(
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

  // Autonomous 100% Tipping-Point Auto-Resolution:
  // If any un-forked causal thread hits 100% pressure, galactic momentum tips on its own
  // without requiring the player to ever open the Divergence modal.
  const steppedDiv = ensureReactiveDivergenceState(stepped);
  const tippingThreads = steppedDiv.threads.filter(
    (t) => t.progress >= 100 && t.forkChoice === null
  );
  if (tippingThreads.length > 0) {
    const stability = stepped.galacticState?.galacticStability ?? 55;
    let updatedThreads = [...steppedDiv.threads];
    let updatedRipples = [...steppedDiv.ripples];
    let updatedDivIndex = steppedDiv.divergenceIndex;
    let updatedAutoCount = steppedDiv.autoResolvedCount ?? 0;
    const autoNews: HoloNetNewsItem[] = [];
    const autoChronicle: CharacterState['chronicle'] = [];
    let flippedDivergent = false;

    const era = catalog.eras.find((e) => e.id === stepped.eraId);
    const planet = catalog.planets.find((p) => p.id === stepped.currentPlanetId);

    for (const tipped of tippingThreads) {
      const meta = getThreadMeta(tipped.id);
      const chosenFork: DivergenceForkChoice =
        stability <= 48 || updatedDivIndex >= 45 || tipped.id === driftThread
          ? 'fracture_open'
          : stability >= 72
            ? 'stabilize_canon'
            : 'shadow_compromise';

      const title =
        chosenFork === 'fracture_open'
          ? meta.fractureTitle
          : chosenFork === 'shadow_compromise'
            ? meta.compromiseTitle
            : meta.stabilizeTitle;
      const summary =
        chosenFork === 'fracture_open'
          ? meta.fractureSummary
          : chosenFork === 'shadow_compromise'
            ? meta.compromiseSummary
            : meta.stabilizeSummary;

      const ripple: ReactiveDivergenceRipple = {
        id: `rip_auto_${tipped.id}_${stepped.currentYear}_${updatedRipples.length + 1}`,
        threadId: tipped.id,
        forkChoice: chosenFork,
        title,
        summary,
        enactedYear: stepped.currentYear,
        enactedByGeneration: stepped.generation ?? 1,
        active: true,
        automated: true,
      };
      updatedRipples = [ripple, ...updatedRipples].slice(0, 24);
      updatedAutoCount += 1;

      const divBoost =
        chosenFork === 'fracture_open' ? 14 : chosenFork === 'shadow_compromise' ? 8 : -6;
      updatedDivIndex = clamp(updatedDivIndex + divBoost, 0, 100);
      if (chosenFork === 'fracture_open' || chosenFork === 'shadow_compromise') {
        flippedDivergent = true;
      }

      updatedThreads = updatedThreads.map((t) =>
        t.id === tipped.id
          ? {
              ...t,
              progress: chosenFork === 'stabilize_canon' ? 60 : 100,
              stage: deriveThreadStage(chosenFork === 'stabilize_canon' ? 60 : 100, chosenFork),
              forkChoice: chosenFork,
              forkYear: stepped.currentYear,
              keynoteShift: `Autonomous tipping point: ${summary}`,
            }
          : t
      );

      autoNews.push({
        id: `hn_autofork_${tipped.id}_${stepped.currentYear}`,
        year: stepped.currentYear,
        eraId: stepped.eraId,
        category: 'politics',
        headline: `GALACTIC TIPPING POINT: ${title}`,
        summary: `Accumulated sector events pushed ${meta.label} past 100% pressure. ${summary} [${era?.name ?? stepped.eraId}]`,
        bureau: `${planet?.name ?? stepped.homeworld} Chrono-Dispatch`,
        planetId: stepped.currentPlanetId,
        planetName: planet?.name ?? stepped.homeworld,
        relatedLoreId: tipped.id,
      });

      autoChronicle.push({
        id: makeMonotonicChronicleId(
          'div_auto',
          stepped.currentYear,
          stepped.age,
          stepped.chronicle.length + 1 + autoChronicle.length
        ),
        year: stepped.currentYear,
        age: stepped.age,
        type: 'milestone',
        title: `Galactic Tipping Point: ${title}`,
        body: `Events across the galaxy pushed ${meta.label} to 100% pressure, triggering an autonomous shift: ${summary} (Timeline Index ${updatedDivIndex}%).`,
      });
    }

    const nextBranch = deriveBranchTitle(updatedThreads, updatedDivIndex, stepped);
    const nextGalacticState =
      flippedDivergent && stepped.galacticState
        ? {
            ...stepped.galacticState,
            timelineMode: 'divergent' as const,
            divergenceCount: (stepped.galacticState.divergenceCount ?? 0) + tippingThreads.length,
          }
        : stepped.galacticState;

    stepped = {
      ...stepped,
      ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
      divergenceEngine: {
        ...steppedDiv,
        divergenceIndex: updatedDivIndex,
        timelineBranchTitle: nextBranch,
        threads: updatedThreads,
        ripples: updatedRipples,
        autoResolvedCount: updatedAutoCount,
      },
      holoNetNews: [...autoNews, ...(stepped.holoNetNews ?? [])].slice(0, 28),
      chronicle: [...autoChronicle, ...stepped.chronicle].slice(0, 150),
    };
  }

  // Apply live world effects from active divergence ripples (dividends, heat drift, stability drift, standing sway)
  const worldFx = computeActiveDivergenceWorldEffects(stepped);
  if (
    worldFx.annualRippleDividend > 0 ||
    worldFx.annualHeatDrift !== 0 ||
    worldFx.stabilityAnnualDrift !== 0 ||
    worldFx.repSwayBonus > 0
  ) {
    const nextCredits = stepped.credits + worldFx.annualRippleDividend;
    const nextHeat = clamp((stepped.galactic_heat ?? 0) + worldFx.annualHeatDrift, 0, 100);
    const nextGalacticState =
      stepped.galacticState && worldFx.stabilityAnnualDrift !== 0
        ? {
            ...stepped.galacticState,
            galacticStability: clamp(
              stepped.galacticState.galacticStability + worldFx.stabilityAnnualDrift,
              0,
              100
            ),
          }
        : stepped.galacticState;
    const nextFactionRep =
      worldFx.repSwayBonus > 0 && stepped.factionId !== 'independent_civilian'
        ? {
            ...stepped.factionRep,
            [stepped.factionId]: clamp(
              (stepped.factionRep[stepped.factionId] ?? 0) + worldFx.repSwayBonus,
              -100,
              100
            ),
          }
        : stepped.factionRep;

    stepped = {
      ...stepped,
      credits: nextCredits,
      peakCredits: Math.max(stepped.peakCredits, nextCredits),
      galactic_heat: nextHeat,
      factionRep: nextFactionRep,
      ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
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
    promptedTurningPointYears: {},
    autoResolvedCount: prev.autoResolvedCount ?? 0,
  };
}
