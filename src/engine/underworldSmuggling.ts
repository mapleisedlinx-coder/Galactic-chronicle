import { prependChronicle, recentChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { clampRange as clamp } from './limits';
import underworldRoutesJson from '../data/underworld_routes.json';
import { makeMonotonicChronicleId } from './chronicleIds';
import { getCanonDivergenceBonusSummary } from './canonDivergence';
import { getStarshipDeckBonuses } from './forgeAndShowdowns';
import { getLivingCompanionBonuses } from './livingCompanions';
import type {
  CharacterState,
  EligibilityResult,
  GameCatalog,
  JobData,
  PromotionBranchOption,
  UnderworldRouteActionId,
  UnderworldRouteActionOption,
  UnderworldRouteActionResult,
  UnderworldRouteControlTier,
  UnderworldRouteDef,
  UnderworldRouteState,
  UnderworldRouteSummary,
  UnderworldSmugglingState,
  UnderworldSyndicateSummary,
  UnderworldVigoStep,
} from './types';

export const UNDERWORLD_FACTION_IDS = [
  'black_sun',
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'bounty_hunters_guild',
] as const;

const DEFAULT_UNDERWORLD_ROUTES: UnderworldRouteDef[] = (
  underworldRoutesJson as unknown as { routes: UnderworldRouteDef[] }
).routes;

const CONTROL_TIER_LABELS: Record<UnderworldRouteControlTier, string> = {
  outsider: 'Outsider',
  foothold: 'Foothold',
  contested: 'Contested',
  dominant: 'Syndicate Dominant',
  monopoly: 'Shadow Monopoly',
};

const CONTROL_TIER_YIELD_FACTOR: Record<UnderworldRouteControlTier, number> = {
  outsider: 0,
  foothold: 0.28,
  contested: 0.55,
  dominant: 1.0,
  monopoly: 1.55,
};

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeFiniteNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return clamp(Math.round(fallback), min, max);
  }
  return clamp(Math.round(value), min, max);
}

function sanitizeRivalMap(
  raw: unknown,
  fallback: Record<string, number>
): Record<string, number> {
  const source =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : fallback;
  const clean: Record<string, number> = {};
  for (const [key, val] of Object.entries(source)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key) || typeof key !== 'string' || !key.trim()) continue;
    clean[key] = sanitizeFiniteNumber(val, fallback[key] ?? 0, 0, 100);
  }
  return clean;
}

export function isUnderworldFaction(factionId: string | null | undefined): boolean {
  if (!factionId) return false;
  return (UNDERWORLD_FACTION_IDS as readonly string[]).includes(factionId);
}

export function isVigoJobTitle(title: string | null | undefined): boolean {
  if (!title) return false;
  return /\bvigo\b/i.test(title);
}

export function isShadowVigoJobTitle(title: string | null | undefined): boolean {
  if (!title) return false;
  return /shadow\s+vigo|high\s+shadow\s+vigo|eternal\s+shadow\s+vigo/i.test(title);
}

export function getUnderworldRoutesCatalog(catalog?: GameCatalog | null): UnderworldRouteDef[] {
  if (catalog?.underworldRoutes && catalog.underworldRoutes.length > 0) {
    return catalog.underworldRoutes;
  }
  return DEFAULT_UNDERWORLD_ROUTES;
}

export function getUnderworldRouteControlTier(
  playerInfluence: number,
  topRivalInfluence: number
): UnderworldRouteControlTier {
  if (playerInfluence >= 75 && playerInfluence >= topRivalInfluence + 15) {
    return 'monopoly';
  }
  if (playerInfluence >= 55 && playerInfluence >= topRivalInfluence) {
    return 'dominant';
  }
  if (playerInfluence >= 35) {
    return 'contested';
  }
  if (playerInfluence >= 15) {
    return 'foothold';
  }
  return 'outsider';
}

export function getUnderworldControlTierLabel(tier: UnderworldRouteControlTier): string {
  return CONTROL_TIER_LABELS[tier] ?? 'Outsider';
}

function getTopRival(
  rivalInfluences: Record<string, number>,
  excludeFactionId: string
): { factionId: string | null; influence: number } {
  let bestId: string | null = null;
  let bestVal = 0;
  for (const [fid, val] of Object.entries(rivalInfluences)) {
    if (fid === excludeFactionId) continue;
    if (val > bestVal) {
      bestVal = val;
      bestId = fid;
    }
  }
  return { factionId: bestId, influence: bestVal };
}

function resolveActiveSyndicateId(state: CharacterState, catalog?: GameCatalog | null): string {
  if (isUnderworldFaction(state.factionId)) {
    return state.factionId;
  }
  const era = catalog?.eras.find((e) => e.id === state.eraId);
  const activeFactions = era?.activeFactions ?? [];
  if (activeFactions.includes('black_sun')) return 'black_sun';
  if (activeFactions.includes('hutt_cartel')) return 'hutt_cartel';
  return 'hutt_cartel';
}

function recomputeNetworkRollups(
  routes: Record<string, UnderworldRouteState>,
  activeSyndicateId: string,
  prevTotalDividends: number,
  lastAuditYear?: number
): UnderworldSmugglingState {
  let routesControlledCount = 0;
  let monopolyCount = 0;
  let influenceSum = 0;
  let count = 0;

  const updatedRoutes: Record<string, UnderworldRouteState> = {};
  for (const [rid, raw] of Object.entries(routes)) {
    const topRival = getTopRival(raw.rivalInfluences, activeSyndicateId);
    const controlTier = getUnderworldRouteControlTier(raw.playerInfluence, topRival.influence);
    if (controlTier === 'dominant' || controlTier === 'monopoly') {
      routesControlledCount += 1;
    }
    if (controlTier === 'monopoly') {
      monopolyCount += 1;
    }
    influenceSum += raw.playerInfluence;
    count += 1;
    updatedRoutes[rid] = {
      ...raw,
      playerInfluence: clamp(Math.round(raw.playerInfluence), 0, 100),
      customsHeat: clamp(Math.round(raw.customsHeat), 0, 100),
      controlTier,
    };
  }

  const avgInfluence = count > 0 ? influenceSum / count : 0;
  const vigoCouncilStanding = clamp(
    Math.round(avgInfluence * 0.65 + routesControlledCount * 10 + monopolyCount * 12),
    0,
    100
  );

  return {
    routes: updatedRoutes,
    totalDividendsEarned: prevTotalDividends,
    routesControlledCount,
    monopolyCount,
    vigoCouncilStanding,
    lastAuditYear,
  };
}

export function ensureUnderworldSmugglingState(
  state: CharacterState,
  catalog?: GameCatalog | null
): UnderworldSmugglingState {
  const routeDefs = getUnderworldRoutesCatalog(catalog);
  const activeSyndicateId = resolveActiveSyndicateId(state, catalog);
  const existing = state.underworldNetwork;
  const isUW = isUnderworldFaction(state.factionId);
  const rankTier = state.highestRankTier ?? 1;

  const routes: Record<string, UnderworldRouteState> = {};
  for (const def of routeDefs) {
    const prev = existing?.routes?.[def.id];
    if (prev && typeof prev === 'object' && typeof prev.playerInfluence === 'number') {
      routes[def.id] = {
        routeId: def.id,
        playerInfluence: sanitizeFiniteNumber(prev.playerInfluence, 0, 0, 100),
        rivalInfluences: sanitizeRivalMap(prev.rivalInfluences, def.defaultRivals),
        customsHeat: sanitizeFiniteNumber(prev.customsHeat, def.baseCustomsRisk, 0, 100),
        controlTier: prev.controlTier ?? 'outsider',
        opsUsedThisYear: sanitizeFiniteNumber(prev.opsUsedThisYear, 0, 0, 10),
        lastActionYear:
          typeof prev.lastActionYear === 'number' && Number.isFinite(prev.lastActionYear)
            ? prev.lastActionYear
            : undefined,
      };
    } else {
      const rivalInfluences: Record<string, number> = {};
      for (const [fid, val] of Object.entries(def.defaultRivals)) {
        if (FORBIDDEN_OBJECT_KEYS.has(fid)) continue;
        if (fid === activeSyndicateId && isUW) {
          rivalInfluences[fid] = Math.max(8, Math.round(val * 0.4));
        } else {
          rivalInfluences[fid] = clamp(Math.round(val), 0, 100);
        }
      }
      const preferredBoost = def.preferredSyndicates.includes(activeSyndicateId) ? 10 : 4;
      const initialPlayerInfluence = isUW
        ? clamp(preferredBoost + Math.min(20, Math.floor(rankTier * 1.5)), 8, 36)
        : 4;

      const topRival = getTopRival(rivalInfluences, activeSyndicateId);
      routes[def.id] = {
        routeId: def.id,
        playerInfluence: initialPlayerInfluence,
        rivalInfluences,
        customsHeat: def.baseCustomsRisk,
        controlTier: getUnderworldRouteControlTier(initialPlayerInfluence, topRival.influence),
        opsUsedThisYear: 0,
      };
    }
  }

  const safeTotalDividends =
    typeof existing?.totalDividendsEarned === 'number' &&
    Number.isFinite(existing.totalDividendsEarned)
      ? Math.max(0, Math.round(existing.totalDividendsEarned))
      : 0;
  const safeLastAuditYear =
    typeof existing?.lastAuditYear === 'number' && Number.isFinite(existing.lastAuditYear)
      ? existing.lastAuditYear
      : undefined;

  return recomputeNetworkRollups(
    routes,
    activeSyndicateId,
    safeTotalDividends,
    safeLastAuditYear
  );
}

export function inheritUnderworldNetworkForHeir(
  parentState: CharacterState,
  catalog?: GameCatalog | null
): UnderworldSmugglingState | undefined {
  if (!parentState.underworldNetwork) return undefined;
  const normalized = ensureUnderworldSmugglingState(parentState, catalog);
  const activeSyndicateId = resolveActiveSyndicateId(parentState, catalog);
  const inheritedRoutes: Record<string, UnderworldRouteState> = {};

  for (const [rid, rState] of Object.entries(normalized.routes)) {
    const inheritedInfluence = clamp(Math.round(rState.playerInfluence * 0.65), 0, 100);
    const cooledHeat = clamp(Math.round(rState.customsHeat - 15), 12, 100);
    const topRival = getTopRival(rState.rivalInfluences, activeSyndicateId);
    inheritedRoutes[rid] = {
      routeId: rid,
      playerInfluence: inheritedInfluence,
      rivalInfluences: { ...rState.rivalInfluences },
      customsHeat: cooledHeat,
      controlTier: getUnderworldRouteControlTier(inheritedInfluence, topRival.influence),
      opsUsedThisYear: 0,
      lastActionYear: undefined,
    };
  }

  return recomputeNetworkRollups(
    inheritedRoutes,
    activeSyndicateId,
    normalized.totalDividendsEarned,
    undefined
  );
}

export function getUnderworldPromotionBonuses(state: CharacterState): {
  routesControlledCount: number;
  monopolyCount: number;
  vigoCouncilStanding: number;
  promotionMeritBonus: number;
  tenureDiscount: number;
} {
  const net = state.underworldNetwork;
  if (!net) {
    return {
      routesControlledCount: 0,
      monopolyCount: 0,
      vigoCouncilStanding: 0,
      promotionMeritBonus: 0,
      tenureDiscount: 0,
    };
  }
  const routesControlledCount = net.routesControlledCount ?? 0;
  const monopolyCount = net.monopolyCount ?? 0;
  const vigoCouncilStanding = net.vigoCouncilStanding ?? 0;
  const promotionMeritBonus = Math.min(
    25,
    routesControlledCount * 5 + monopolyCount * 5
  );
  const tenureDiscount = routesControlledCount >= 2 || monopolyCount >= 1 ? 1 : 0;

  return {
    routesControlledCount,
    monopolyCount,
    vigoCouncilStanding,
    promotionMeritBonus,
    tenureDiscount,
  };
}

export interface SyndicateTycoonSynergy {
  depotCount: number;
  routeDividendBonusPct: number;
  convoyOddsBonus: number;
  scarcityDividendBonusPct: number;
  scarceRegionCount: number;
  controlledLanes: number;
  monopolyLanes: number;
  supplyShieldPct: number;
}

export function getSyndicateTycoonSynergy(state: CharacterState): SyndicateTycoonSynergy {
  const firms = state.world?.firms ?? [];
  const depotCount = firms.filter(
    (f) => (f.board?.losses ?? 0) < 2 && f.board?.yard?.buildings?.includes('depot')
  ).length;
  const scarceRegionCount = (state.winds?.regions ?? []).filter((r) => r.supply < 35).length;
  const controlledLanes = state.underworldNetwork?.routesControlledCount ?? 0;
  const monopolyLanes = state.underworldNetwork?.monopolyCount ?? 0;

  return {
    depotCount,
    routeDividendBonusPct: depotCount * 10,
    convoyOddsBonus: Math.min(0.18, depotCount * 0.08),
    scarcityDividendBonusPct: scarceRegionCount > 0 ? Math.min(25, scarceRegionCount * 10) : 0,
    scarceRegionCount,
    controlledLanes,
    monopolyLanes,
    supplyShieldPct: Math.min(55, controlledLanes * 15 + monopolyLanes * 10),
  };
}

function computeRouteAnnualDividend(
  def: UnderworldRouteDef,
  routeState: UnderworldRouteState,
  state: CharacterState,
  currentJob: JobData | undefined
): number {
  const tierFactor = CONTROL_TIER_YIELD_FACTOR[routeState.controlTier] ?? 0;
  if (tierFactor <= 0) return 0;

  const eraMult = def.eraYieldMultiplier?.[state.eraId] ?? 1;
  const influenceFactor = 0.5 + (routeState.playerInfluence / 100) * 0.9;
  const vigoBonus = isShadowVigoJobTitle(currentJob?.title)
    ? 1.35
    : isVigoJobTitle(currentJob?.title)
      ? 1.2
      : isUnderworldFaction(state.factionId)
        ? 1.08
        : 0.92;
  const rankTier = currentJob?.rankTier ?? state.highestRankTier ?? 1;
  const apexMult = rankTier >= 16 ? 1.4 : rankTier >= 12 ? 1.2 : 1.0;
  const shipDeck = getStarshipDeckBonuses(state);
  const canonBonus = getCanonDivergenceBonusSummary(state);
  const companionBonus = getLivingCompanionBonuses(state);
  const tycoonSynergy = getSyndicateTycoonSynergy(state);
  const effectiveHeat = Math.max(0, routeState.customsHeat - shipDeck.heatReduction - companionBonus.heatReduction);
  const heatDrag = effectiveHeat >= 75 ? 0.72 : effectiveHeat >= 55 ? 0.88 : 1.0;
  const expansionMult =
    1 +
    (shipDeck.smugglingYieldBonusPct +
      canonBonus.smugglingYieldBonusPct +
      companionBonus.smugglingYieldBonusPct +
      tycoonSynergy.routeDividendBonusPct +
      tycoonSynergy.scarcityDividendBonusPct) /
      100;

  return Math.max(
    0,
    Math.round(
      def.baseAnnualYield *
        eraMult *
        tierFactor *
        influenceFactor *
        vigoBonus *
        apexMult *
        heatDrag *
        expansionMult
    )
  );
}

function getMaxOpsPerRoutePerYear(state: CharacterState, currentJob: JobData | undefined): number {
  const tier = currentJob?.rankTier ?? state.highestRankTier ?? 1;
  if (isShadowVigoJobTitle(currentJob?.title) || tier >= 16) return 3;
  if (isVigoJobTitle(currentJob?.title) || tier >= 8) return 2;
  return 1;
}

export function buildUnderworldSyndicateSummary(
  state: CharacterState,
  catalog: GameCatalog,
  helpers: {
    getJobById: (catalog: GameCatalog, id: string | null) => JobData | undefined;
    getJobsForEra: (catalog: GameCatalog, eraId: string) => JobData[];
    getFactionById: (catalog: GameCatalog, id: string) => { id: string; name: string; shortName: string } | undefined;
    getPromotionOptions: (state: CharacterState, catalog: GameCatalog) => PromotionBranchOption[];
    checkJobEligibility: (state: CharacterState, job: JobData, catalog: GameCatalog) => EligibilityResult;
  }
): UnderworldSyndicateSummary {
  const network = ensureUnderworldSmugglingState(state, catalog);
  const currentJob = helpers.getJobById(catalog, state.currentJobId);
  const activeSyndicateId = resolveActiveSyndicateId(state, catalog);
  const activeSyndicateObj = helpers.getFactionById(catalog, activeSyndicateId);
  const activeSyndicateName = activeSyndicateObj?.name ?? activeSyndicateId;
  const isUW = isUnderworldFaction(state.factionId);
  const routeDefs = getUnderworldRoutesCatalog(catalog);
  const maxOpsPerYear = getMaxOpsPerRoutePerYear(state, currentJob);

  const promoOptions = currentJob ? helpers.getPromotionOptions(state, catalog) : [];
  const promoById = new Map(promoOptions.map((o) => [o.targetJob.id, o]));

  // Resolve the active era's Shadow Vigo / Underworld Syndicate ladder
  const eraJobs = helpers.getJobsForEra(catalog, state.eraId);
  const shadowVigoChain = eraJobs
    .filter((j) => j.id.includes('_uw_shadow_vigo_t'))
    .sort((a, b) => a.rankTier - b.rankTier);

  const ladderSource =
    shadowVigoChain.length > 0
      ? shadowVigoChain
      : eraJobs
          .filter((j) => j.faction === activeSyndicateId)
          .sort((a, b) => a.rankTier - b.rankTier);

  const currentTier = currentJob?.rankTier ?? 0;
  const onThisLadder = Boolean(currentJob && ladderSource.some((j) => j.id === currentJob.id));

  const vigoLadder: UnderworldVigoStep[] = ladderSource.map((job) => {
    const isCurrent = currentJob?.id === job.id;
    const isCompleted = onThisLadder && !isCurrent && currentTier > job.rankTier;
    const directPromo = promoById.get(job.id);
    const entryCheck = !currentJob || !onThisLadder ? helpers.checkJobEligibility(state, job, catalog) : null;

    let status: UnderworldVigoStep['status'] = 'upcoming';
    let eligible = false;
    let unmetReasons: string[] = [];

    if (isCurrent) {
      status = 'current';
    } else if (isCompleted) {
      status = 'completed';
    } else if (directPromo) {
      status = directPromo.eligible ? 'next_eligible' : 'next_locked';
      eligible = directPromo.eligible;
      unmetReasons = directPromo.reasons;
    } else if (job.rankTier === 1 && entryCheck) {
      status = entryCheck.eligible ? 'available_entry' : 'upcoming';
      eligible = entryCheck.eligible;
      unmetReasons = entryCheck.reasons;
    } else if (
      entryCheck &&
      entryCheck.eligible &&
      !onThisLadder &&
      job.rankTier <= Math.max(3, (state.highestRankTier ?? 1) + 1)
    ) {
      status = 'available_entry';
      eligible = true;
    }

    return {
      job,
      tier: job.rankTier,
      isVigoRole: isVigoJobTitle(job.title),
      isShadowVigoRole: isShadowVigoJobTitle(job.title),
      status,
      eligible,
      unmetReasons,
    };
  });

  // Build dynamic smuggling route summaries
  const isIncarcerated = Boolean(state.prison);
  const isMinor = state.age < 16;
  let totalProjectedAnnualDividend = 0;
  let heatSum = 0;

  const routes: UnderworldRouteSummary[] = routeDefs.map((def) => {
    const rState = network.routes[def.id];
    const topRival = getTopRival(rState.rivalInfluences, activeSyndicateId);
    const topRivalName = topRival.factionId
      ? helpers.getFactionById(catalog, topRival.factionId)?.shortName ?? topRival.factionId
      : 'Uncontested';
    const projectedAnnualDividend = computeRouteAnnualDividend(def, rState, state, currentJob);
    totalProjectedAnnualDividend += projectedAnnualDividend;
    heatSum += rState.customsHeat;

    const opsLeft = Math.max(0, maxOpsPerYear - rState.opsUsedThisYear);
    const commonBlock = !state.alive
      ? 'Character is deceased'
      : isIncarcerated
        ? 'Blocked while imprisoned'
        : isMinor
          ? 'Must be age 16+ to run syndicate corridors'
          : opsLeft <= 0
            ? `Annual ops limit reached (${maxOpsPerYear}/yr)`
            : null;

    const bribeCost = Math.round(1400 + rState.customsHeat * 35);
    const enforcerCost = Math.round(2600 + rState.playerInfluence * 45);
    const sabotageCost = Math.round(3200 + topRival.influence * 50);

    const actions: UnderworldRouteActionOption[] = [
      {
        id: 'bribe_customs',
        label: 'Bribe Customs',
        costCredits: bribeCost,
        summary: 'Cut customs patrol heat sharply and secure quiet docking clearance.',
        heatDeltaPreview: -22,
        influenceDeltaPreview: '+6 to +10%',
        disabledReason:
          commonBlock ?? (state.credits < bribeCost ? `Need ${bribeCost.toLocaleString()} cr` : null),
      },
      {
        id: 'deploy_enforcers',
        label: 'Deploy Enforcers',
        costCredits: enforcerCost,
        summary: 'Station syndicate skiffs along hyperlane buoys to push out rival crews.',
        heatDeltaPreview: 8,
        influenceDeltaPreview: '+12 to +18%',
        disabledReason:
          commonBlock ??
          (state.credits < enforcerCost ? `Need ${enforcerCost.toLocaleString()} cr` : null),
      },
      {
        id: 'run_ghost_convoy',
        label: 'Run Ghost Convoy',
        costCredits: 0,
        summary: 'Thread contraband past patrols for immediate credits & influence (risks fine).',
        heatDeltaPreview: 6,
        influenceDeltaPreview: '+8 to +14%',
        disabledReason: commonBlock,
      },
      {
        id: 'sabotage_rival_cartel',
        label: 'Sabotage Rival Cartel',
        costCredits: sabotageCost,
        summary: 'Shadow Vigo covert strike—cripple the top rival syndicate share directly.',
        heatDeltaPreview: 5,
        influenceDeltaPreview: '+10 to +16% · Rival -18%',
        disabledReason:
          commonBlock ??
          (topRival.influence <= 4
            ? 'No active rival syndicate share left to sabotage'
            : state.credits < sabotageCost
              ? `Need ${sabotageCost.toLocaleString()} cr`
              : null),
      },
    ];

    return {
      def,
      state: rState,
      controlTierLabel: getUnderworldControlTierLabel(rState.controlTier),
      topRivalFactionId: topRival.factionId,
      topRivalName,
      topRivalInfluence: topRival.influence,
      projectedAnnualDividend,
      maxOpsPerYear,
      actions,
    };
  });

  const promoBonuses = getUnderworldPromotionBonuses({
    ...state,
    underworldNetwork: network,
  });
  const tycoonSynergy = getSyndicateTycoonSynergy({
    ...state,
    underworldNetwork: network,
  });

  return {
    isUnderworldFaction: isUW,
    activeSyndicateId,
    activeSyndicateName,
    currentRoleIsVigo: isVigoJobTitle(currentJob?.title),
    currentRoleIsShadowVigo: isShadowVigoJobTitle(currentJob?.title),
    vigoCouncilStanding: network.vigoCouncilStanding,
    routesControlledCount: network.routesControlledCount,
    monopolyCount: network.monopolyCount,
    totalProjectedAnnualDividend,
    totalDividendsEarned: network.totalDividendsEarned,
    averageCustomsHeat: routes.length > 0 ? Math.round(heatSum / routes.length) : 0,
    promotionFastTrackActive: promoBonuses.tenureDiscount > 0,
    smugglingPromotionMeritBonus: promoBonuses.promotionMeritBonus,
    tycoonSynergy,
    vigoLadder,
    routes,
  };
}

export function executeSmugglingRouteAction(
  state: CharacterState,
  catalog: GameCatalog,
  routeId: string,
  actionId: UnderworldRouteActionId,
  rng: RngFn = Math.random
): UnderworldRouteActionResult {
  if (!state.alive) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Deceased characters cannot direct smuggling operations.',
      creditsDelta: 0,
      influenceDelta: 0,
      heatDelta: 0,
    };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Cannot direct corridor operations while incarcerated.',
      creditsDelta: 0,
      influenceDelta: 0,
      heatDelta: 0,
    };
  }
  if (state.age < 16) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Must be at least age 16 to operate syndicate smuggling corridors.',
      creditsDelta: 0,
      influenceDelta: 0,
      heatDelta: 0,
    };
  }

  const routeDefs = getUnderworldRoutesCatalog(catalog);
  const def = routeDefs.find((r) => r.id === routeId);
  if (!def) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Unknown smuggling route: ${routeId}`,
      creditsDelta: 0,
      influenceDelta: 0,
      heatDelta: 0,
    };
  }

  const network = ensureUnderworldSmugglingState(state, catalog);
  const rState = network.routes[def.id];
  const currentJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const maxOps = getMaxOpsPerRoutePerYear(state, currentJob);

  if (rState.opsUsedThisYear >= maxOps) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Reached the annual operation cap (${maxOps}/yr) on ${def.name}. Age up to resume.`,
      creditsDelta: 0,
      influenceDelta: 0,
      heatDelta: 0,
    };
  }

  const activeSyndicateId = resolveActiveSyndicateId(state, catalog);
  const topRival = getTopRival(rState.rivalInfluences, activeSyndicateId);
  const isShadowVigo = isShadowVigoJobTitle(currentJob?.title);
  const isVigo = isVigoJobTitle(currentJob?.title);

  const bribeCost = Math.round(1400 + rState.customsHeat * 35);
  const enforcerCost = Math.round(2600 + rState.playerInfluence * 45);
  const sabotageCost = Math.round(3200 + topRival.influence * 50);

  const costMap: Record<UnderworldRouteActionId, number> = {
    bribe_customs: bribeCost,
    deploy_enforcers: enforcerCost,
    run_ghost_convoy: 0,
    sabotage_rival_cartel: sabotageCost,
  };
  const cost = costMap[actionId];
  if (state.credits < cost) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Insufficient credits: need ${cost.toLocaleString()} cr for this corridor operation.`,
      creditsDelta: 0,
      influenceDelta: 0,
      heatDelta: 0,
    };
  }

  let creditsDelta = -cost;
  let influenceDelta = 0;
  let heatDelta = 0;
  let meritDelta = 0;
  let repDelta = 0;
  let outcome: 'success' | 'fail' = 'success';
  let headline = '';
  let message = '';
  const nextRivals = { ...rState.rivalInfluences };
  const statDeltas = { intellect: 0, combat: 0, charisma: 0, morale: 0 };

  if (actionId === 'bribe_customs') {
    const charismaEdge = Math.floor((state.stats.charisma ?? 40) / 25);
    heatDelta = -(18 + Math.floor(rng() * 8) + charismaEdge);
    influenceDelta = 6 + Math.floor(rng() * 5) + (isVigo ? 2 : 0);
    meritDelta = 3;
    repDelta = 3;
    statDeltas.charisma = 1;
    headline = `Customs Bribed on ${def.name}`;
    message = `Paid ${cost.toLocaleString()} cr to corrupt sector inspectors along ${def.name}. Customs heat dropped by ${Math.abs(heatDelta)} and syndicate influence rose +${influenceDelta}%.`;
  } else if (actionId === 'deploy_enforcers') {
    const combatEdge = Math.floor((state.stats.combat ?? 40) / 25);
    influenceDelta = 12 + Math.floor(rng() * 6) + combatEdge + (isVigo ? 2 : 0);
    heatDelta = 8;
    if (topRival.factionId) {
      nextRivals[topRival.factionId] = clamp(
        (nextRivals[topRival.factionId] ?? 0) - (8 + Math.floor(rng() * 5)),
        0,
        100
      );
    }
    meritDelta = 5;
    repDelta = 4;
    statDeltas.combat = 1;
    headline = `Enforcers Deployed on ${def.name}`;
    message = `Armed syndicate skiffs secured hyperspace relays along ${def.name} for ${cost.toLocaleString()} cr (+${influenceDelta}% influence, +${heatDelta} heat).`;
  } else if (actionId === 'run_ghost_convoy') {
    const tycoonSynergy = getSyndicateTycoonSynergy(state);
    const skillScore =
      (state.stats.intellect ?? 40) * 0.45 +
      (state.stats.charisma ?? 40) * 0.35 +
      (isShadowVigo ? 18 : isVigo ? 10 : 0) -
      rState.customsHeat * 0.45;
    const successChance = clamp(0.42 + skillScore / 120 + tycoonSynergy.convoyOddsBonus, 0.25, 0.96);
    const passed = rng() < successChance;
    if (passed) {
      const eraMult = def.eraYieldMultiplier?.[state.eraId] ?? 1;
      const scarcityMult = tycoonSynergy.scarceRegionCount > 0 ? 1.12 : 1;
      const profit = Math.round(
        (4200 + rState.playerInfluence * 95 + (isShadowVigo ? 4500 : isVigo ? 2200 : 0)) *
          eraMult *
          scarcityMult
      );
      creditsDelta += profit;
      influenceDelta = 8 + Math.floor(rng() * 6) + (isShadowVigo ? 3 : 0);
      heatDelta = isShadowVigo ? 4 : 6;
      meritDelta = 6;
      repDelta = 4;
      statDeltas.intellect = 1;
      statDeltas.morale = 2;
      headline = `Ghost Convoy Cleared ${def.name}`;
      message = `Threaded ${def.commodity} past patrol cordons on ${def.name}, netting +${profit.toLocaleString()} cr and +${influenceDelta}% syndicate influence${tycoonSynergy.depotCount > 0 ? ' (sheltered via corporate freight depot)' : ''}.`;
    } else {
      outcome = 'fail';
      const depotShield = Math.min(0.35, tycoonSynergy.depotCount * 0.15);
      const fine = Math.min(
        state.credits,
        Math.round((1800 + rState.customsHeat * 45) * (1 - depotShield))
      );
      creditsDelta -= fine;
      influenceDelta = -4;
      heatDelta = 12;
      statDeltas.morale = -3;
      headline = `Customs Interdiction on ${def.name}`;
      message = `Sector patrol corvettes intercepted the ghost convoy on ${def.name}, seizing ${fine.toLocaleString()} cr in cargo (-4% influence, +12 heat).`;
    }
  } else {
    // sabotage_rival_cartel
    if (topRival.influence <= 4 || !topRival.factionId) {
      return {
        state,
        success: false,
        outcome: 'blocked',
        message: `No rival syndicate holds significant territory left on ${def.name}.`,
        creditsDelta: 0,
        influenceDelta: 0,
        heatDelta: 0,
      };
    }
    const covertScore =
      (state.stats.intellect ?? 40) * 0.5 +
      (state.stats.charisma ?? 40) * 0.3 +
      (isShadowVigo ? 22 : isVigo ? 12 : 0);
    const successChance = clamp(0.48 + covertScore / 135, 0.35, 0.95);
    const passed = rng() < successChance;
    if (passed) {
      const rivalDrop = 16 + Math.floor(rng() * 9) + (isShadowVigo ? 4 : 0);
      nextRivals[topRival.factionId] = clamp(
        (nextRivals[topRival.factionId] ?? 0) - rivalDrop,
        0,
        100
      );
      influenceDelta = 10 + Math.floor(rng() * 7) + (isShadowVigo ? 3 : 0);
      heatDelta = 5;
      meritDelta = 7;
      repDelta = 5;
      statDeltas.intellect = 1;
      statDeltas.charisma = 1;
      headline = `Rival Cartel Sabotaged on ${def.name}`;
      message = `Shadow operatives burned rival supply depots along ${def.name} (-${rivalDrop}% rival share, +${influenceDelta}% syndicate influence).`;
    } else {
      outcome = 'fail';
      influenceDelta = -3;
      heatDelta = 10;
      statDeltas.morale = -2;
      headline = `Sabotage Cell Exposed on ${def.name}`;
      message = `Rival counter-agents compromised the strike cell on ${def.name}, costing ${cost.toLocaleString()} cr (-3% influence, +10 heat).`;
    }
  }

  const nextPlayerInfluence = clamp(rState.playerInfluence + influenceDelta, 0, 100);
  const nextHeat = clamp(rState.customsHeat + heatDelta, 0, 100);
  const nextTopRival = getTopRival(nextRivals, activeSyndicateId);
  const nextControlTier = getUnderworldRouteControlTier(nextPlayerInfluence, nextTopRival.influence);

  const updatedRoutes: Record<string, UnderworldRouteState> = {
    ...network.routes,
    [def.id]: {
      ...rState,
      playerInfluence: nextPlayerInfluence,
      rivalInfluences: nextRivals,
      customsHeat: nextHeat,
      controlTier: nextControlTier,
      opsUsedThisYear: rState.opsUsedThisYear + 1,
      lastActionYear: state.currentYear,
    },
  };

  const nextNetwork = recomputeNetworkRollups(
    updatedRoutes,
    activeSyndicateId,
    network.totalDividendsEarned,
    network.lastAuditYear
  );

  const nextCredits = Math.max(0, state.credits + creditsDelta);
  const nextRep = {
    ...state.factionRep,
    [activeSyndicateId]: clamp((state.factionRep[activeSyndicateId] ?? 0) + repDelta, -100, 100),
  };

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    promotionMerit: clamp((state.promotionMerit ?? 0) + meritDelta, 0, 100),
    galactic_heat: clamp((state.galactic_heat ?? 0) + Math.max(0, Math.round(heatDelta * 0.35)), 0, 100),
    factionRep: nextRep,
    stats: {
      ...state.stats,
      intellect: clamp(state.stats.intellect + statDeltas.intellect, 0, 100),
      combat: clamp(state.stats.combat + statDeltas.combat, 0, 100),
      charisma: clamp(state.stats.charisma + statDeltas.charisma, 0, 100),
      morale: clamp(state.stats.morale + statDeltas.morale, 0, 100),
    },
    underworldNetwork: nextNetwork,
    chronicle: prependChronicle({
        id: makeMonotonicChronicleId('uw_op', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: outcome === 'success' ? ('faction' as const) : ('warning' as const),
        title: headline,
        body: message,
      }, state.chronicle),
  };

  return {
    state: nextState,
    success: outcome === 'success',
    outcome,
    message,
    creditsDelta,
    influenceDelta,
    heatDelta,
  };
}

export function advanceUnderworldRoutesOnAgeUp(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  // Only run active corridor simulation if player has interacted with routes or belongs to an Underworld faction
  const isUW = isUnderworldFaction(state.factionId);
  if (!state.underworldNetwork && !isUW) {
    return state;
  }

  const network = ensureUnderworldSmugglingState(state, catalog);
  const routeDefs = getUnderworldRoutesCatalog(catalog);
  const activeSyndicateId = resolveActiveSyndicateId(state, catalog);
  const currentJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const isShadowVigo = isShadowVigoJobTitle(currentJob?.title);

  let annualDividendTotal = 0;
  let crackdownFineTotal = 0;
  const crackdowns: string[] = [];
  const nextRoutes: Record<string, UnderworldRouteState> = {};

  for (const def of routeDefs) {
    const rState = network.routes[def.id];
    if (!rState) continue;

    // 1. Collect illicit dividend from current control standing
    const routeYield = computeRouteAnnualDividend(def, rState, state, currentJob);
    annualDividendTotal += routeYield;

    // 2. Rival cartel pushback & natural customs heat drift
    const nextRivals = { ...rState.rivalInfluences };
    const topRival = getTopRival(nextRivals, activeSyndicateId);
    let nextInfluence = rState.playerInfluence;
    let nextHeat = rState.customsHeat;

    // Active routes attract modest rival pushback if not yet a monopoly or if rivals are strong
    if (nextInfluence >= 15 && topRival.factionId && topRival.influence >= 12) {
      const pushbackBase = rState.controlTier === 'monopoly' ? 2 : 4;
      const pushback = Math.max(
        1,
        Math.floor(rng() * pushbackBase) + (isShadowVigo ? 0 : 1)
      );
      nextInfluence = clamp(nextInfluence - pushback, 0, 100);
      nextRivals[topRival.factionId] = clamp(topRival.influence + Math.ceil(pushback * 0.7), 0, 100);
    }

    // Customs crackdown if heat >= 75
    if (nextHeat >= 75 && nextInfluence >= 15) {
      const fine = Math.min(
        Math.max(0, state.credits + annualDividendTotal - crackdownFineTotal),
        Math.round(2500 + nextHeat * 30)
      );
      crackdownFineTotal += fine;
      nextInfluence = clamp(nextInfluence - 7, 0, 100);
      nextHeat = clamp(nextHeat - 28, 18, 100);
      crackdowns.push(def.name);
    } else {
      // Natural heat cool-down each year
      nextHeat = clamp(nextHeat - (isShadowVigo ? 6 : 4), Math.max(12, Math.round(def.baseCustomsRisk * 0.5)), 100);
    }

    const updatedTopRival = getTopRival(nextRivals, activeSyndicateId);
    nextRoutes[def.id] = {
      ...rState,
      playerInfluence: nextInfluence,
      rivalInfluences: nextRivals,
      customsHeat: nextHeat,
      controlTier: getUnderworldRouteControlTier(nextInfluence, updatedTopRival.influence),
      opsUsedThisYear: 0,
    };
  }

  const nextNetwork = recomputeNetworkRollups(
    nextRoutes,
    activeSyndicateId,
    network.totalDividendsEarned + annualDividendTotal,
    state.currentYear
  );

  const netCreditsDelta = annualDividendTotal - crackdownFineTotal;
  const nextCredits = Math.max(0, state.credits + netCreditsDelta);
  const nextChronicle = [...state.chronicle];

  if (annualDividendTotal > 0 || crackdowns.length > 0) {
    const parts: string[] = [];
    if (annualDividendTotal > 0) {
      parts.push(
        `Controlled smuggling corridors paid +${annualDividendTotal.toLocaleString()} cr in annual illicit tariffs (${nextNetwork.routesControlledCount} dominant, ${nextNetwork.monopolyCount} monopol${nextNetwork.monopolyCount === 1 ? 'y' : 'ies'}).`
      );
    }
    if (crackdowns.length > 0) {
      parts.push(
        `Customs task forces swept ${crackdowns.join(', ')}, seizing ${crackdownFineTotal.toLocaleString()} cr and eroding corridor influence.`
      );
    }
    nextChronicle.unshift({
      id: makeMonotonicChronicleId('uw_yr', state.currentYear, state.age, nextChronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: crackdowns.length > 0 ? ('warning' as const) : ('faction' as const),
      title: 'Syndicate Smuggling Ledger',
      body: parts.join(' '),
    });
  }

  return {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    underworldNetwork: nextNetwork,
    chronicle: recentChronicle(nextChronicle),
  };
}
