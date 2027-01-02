import {localDiplomaticPacts} from './governance/diplomaticScope';
import { clampRange as clamp } from './limits';
import { GALACTIC_CARTOGRAPHY } from './galaxyTerritories';
import { getActiveFactionsForEra } from './catalogIndex';
import { getReputationStanding } from './enginePrimitives';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './governance/timeline';
import { getFactionDiplomacyOptions } from './governance/diplomacy';
import { getWarAndDiplomacyEconomyModifiers } from './economyModifiers';
import { ensureGalacticExpansionState } from './travelLog';
import { getCrewPassiveBonuses } from './expansion/companions';
import { getFleetLogisticsReport } from './chronicleSystems';
import { getFleetPatrolDirectives } from './fleetExpansion';
import { checkFleetCommandAccess, checkHyperlaneConvoyAccess } from './ageAndRoleGates';
import type {
  CharacterState,
  DiplomaticPosture,
  FactionDiplomacyActionId,
  FleetPatrolDirectiveId,
  GameCatalog,
} from './types';

export type SupplyChainRiskLevel = 'Low' | 'Moderate' | 'Elevated' | 'Contested';
export type EscortReadinessBand = 'Secured' | 'Ready' | 'Strained' | 'Exposed' | 'Mothballed';
export type TradeCorridorStatus = 'Open Corridor' | 'Standard Customs' | 'High Tariff' | 'Blockaded';

export interface SupplyChainRouteRow {
  id: string;
  name: string;
  color: string;
  originName: string;
  terminusName: string;
  stopCount: number;
  planetIds: string[];
  regions: string[];
  dominantFactionId: string;
  dominantFactionName: string;
  dominantStanding: string;
  dominantRep: number;
  dominantPosture: DiplomaticPosture;
  siegesOnRoute: number;
  riskLevel: SupplyChainRiskLevel;
  riskScore: number;
  marginMultiplier: number;
  completedRuns: number;
  totalNetProfit: number;
  lastRunYear: number | null;
  patrolCovered: boolean;
  recommendedEscort: 'none' | 'gunship' | 'corvette';
  convoyEligible: boolean;
  convoyLockReason: string | null;
}

export interface FactionTradeStandingRow {
  factionId: string;
  name: string;
  shortName: string;
  isAligned: boolean;
  rep: number;
  standing: string;
  posture: DiplomaticPosture;
  controlledWorlds: number;
  hyperlaneCrossings: number;
  tariffDeltaPct: number;
  corridorStatus: TradeCorridorStatus;
  recommendedActionId: FactionDiplomacyActionId | null;
  recommendedActionLabel: string | null;
  recommendedActionUnlocked: boolean;
  recommendedActionCost: number;
  recommendedActionLockReason: string | null;
}

export interface RegionalEscortReadinessRow {
  region: string;
  worldCount: number;
  dominantFactionId: string;
  dominantFactionName: string;
  activeSieges: number;
  hyperlaneCount: number;
  hyperlaneNames: string[];
  fleetPatrollingHere: boolean;
  readinessScore: number;
  readinessBand: EscortReadinessBand;
  recommendedDirective: FleetPatrolDirectiveId;
  recommendedEscort: 'none' | 'gunship' | 'corvette';
  deploymentLabel: string;
  canDeployPatrol: boolean;
  deployLockReason: string | null;
}

export interface FleetSupplyChainSummary {
  hasFlagship: boolean;
  flagshipCallsign: string | null;
  activeWarships: number;
  activeSquadrons: number;
  combatReadiness: number;
  readinessLabel: string;
  mothballed: boolean;
  effectiveAnnualUpkeep: number;
  mobilizationCost: number;
  refitToFullCost: number;
  patrolDirectiveId: FleetPatrolDirectiveId | null;
  patrolDirectiveName: string;
  patrolSector: string | null;
  canManageFleet: boolean;
  fleetLockReason: string | null;
  totalConvoyRuns: number;
  lifetimeConvoyProfit: number;
  activeTradePacts: number;
  legalCargoMultiplier: number;
  securedRouteCount: number;
  contestedRouteCount: number;
  averageEscortReadiness: number;
}

export interface FleetSupplyChainMatrix {
  summary: FleetSupplyChainSummary;
  routes: SupplyChainRouteRow[];
  standings: FactionTradeStandingRow[];
  regions: RegionalEscortReadinessRow[];
}

const REGION_ORDER: readonly string[] = [
  'Deep Core',
  'Core Worlds',
  'Colonies',
  'Inner Rim',
  'Expansion Region',
  'Mid Rim',
  'Outer Rim',
  'Wild Space',
  'Unknown Regions',
];

const REGION_BASE_HAZARD: Record<string, number> = {
  'Deep Core': 22,
  'Core Worlds': 10,
  Colonies: 16,
  'Inner Rim': 22,
  'Expansion Region': 28,
  'Mid Rim': 36,
  'Outer Rim': 52,
  'Wild Space': 64,
  'Unknown Regions': 72,
};

function matchesSectorText(sectorName: string | undefined, candidates: string[]): boolean {
  const normalized = (sectorName ?? '').trim().toLowerCase();
  if (!normalized) return false;
  return candidates.some((candidate) => {
    const c = candidate.trim().toLowerCase();
    return Boolean(c) && (normalized.includes(c) || c.includes(normalized));
  });
}

function classifyRiskLevel(score: number): SupplyChainRiskLevel {
  if (score >= 68) return 'Contested';
  if (score >= 46) return 'Elevated';
  if (score >= 25) return 'Moderate';
  return 'Low';
}

function classifyEscortBand(score: number, mothballed: boolean): EscortReadinessBand {
  if (mothballed) return 'Mothballed';
  if (score >= 78) return 'Secured';
  if (score >= 56) return 'Ready';
  if (score >= 34) return 'Strained';
  return 'Exposed';
}

export function buildFleetSupplyChainMatrix(
  state: CharacterState,
  catalog: GameCatalog
): FleetSupplyChainMatrix {
  const gState = ensureGalacticTimelineState(state, catalog);
  const exp = ensureGalacticExpansionState(state);
  const crew = getCrewPassiveBonuses(state);
  const logistics = getFleetLogisticsReport(state);
  const warEcon = getWarAndDiplomacyEconomyModifiers(state);
  const convoyGate = checkHyperlaneConvoyAccess(state);
  const fleetGate = checkFleetCommandAccess(state.age);

  const planetById = new Map(catalog.planets.map((p) => [p.id, p]));
  const factionById = new Map(catalog.factions.map((f) => [f.id, f]));
  const activeFactions = getActiveFactionsForEra(catalog, state.eraId);
  const activeSiegePlanetIds = new Set((state.activeSieges ?? []).map((s) => s.planetId));

  const fc = state.fleetCommand;
  const hasFlagship = Boolean(fc?.hullId);
  const patrolDirectiveId = fc?.patrol?.directiveId ?? null;
  const patrolSector = fc?.patrol?.sectorName ?? null;
  const patrolDef = getFleetPatrolDirectives().find((p) => p.id === patrolDirectiveId);
  const activeConvoyRumor = exp.activeRumors.find((r) => r.category === 'convoy' && !r.consumed);

  const escortCount = fc?.escortShips?.length ?? 0;
  const wingmenCount = fc?.wingmenCount ?? 0;
  const fleetEscortCapacity = hasFlagship
    ? Math.min(34, 14 + escortCount * 5 + Math.floor(wingmenCount * 1.5))
    : 0;
  const patrolActiveBonus =
    hasFlagship && !logistics.mothballed && patrolDirectiveId && patrolDirectiveId !== 'standby_reserve'
      ? patrolDirectiveId === 'trade_guard' || patrolDirectiveId === 'anti_piracy_sweep'
        ? 14
        : 8
      : 0;

  const canManageFleet =
    state.alive && !state.prison && fleetGate.allowed && (hasFlagship || logistics.activeSquadrons > 0);
  const fleetLockReason = !state.alive
    ? 'Character is deceased.'
    : state.prison
      ? 'Unavailable while incarcerated.'
      : !fleetGate.allowed
        ? fleetGate.reason ?? 'Requires Age 18+ for fleet command.'
        : !hasFlagship
          ? 'Commission a flagship in Career → Fleet Command to deploy escort patrols.'
          : null;

  // Map every planet's effective controller once (respecting Canon Lock)
  const canonLocked = state.sandboxRules?.history === 'fixed';
  const overrides = canonLocked ? {} : (gState.planetControlOverrides ?? {});
  const planetControllerMap = new Map<string, string>();
  const worldCountByFaction = new Map<string, number>();
  for (const planet of catalog.planets) {
    const canonical =
      planet.controlling_faction_by_era?.[state.eraId] ??
      state.factionId;
    const controllerId = canonLocked
      ? canonical
      : getEffectivePlanetController(state, planet.id, catalog);
    planetControllerMap.set(planet.id, controllerId);
    worldCountByFaction.set(controllerId, (worldCountByFaction.get(controllerId) ?? 0) + 1);
  }

  // Track hyperlane crossings per faction and per region
  const hyperlaneCrossingsByFaction = new Map<string, Set<string>>();
  const hyperlanesByRegion = new Map<string, Set<string>>();

  const routes: SupplyChainRouteRow[] = GALACTIC_CARTOGRAPHY.namedHyperlanes.map((lane) => {
    const routePlanets = lane.planets
      .map((pid) => planetById.get(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const regionSet = new Set<string>();
    const factionTally = new Map<string, number>();
    let siegesOnRoute = 0;
    let flippedStopsOnRoute = 0;

    for (const pid of lane.planets) {
      const planet = planetById.get(pid);
      if (planet?.region) {
        regionSet.add(planet.region);
        const regSet = hyperlanesByRegion.get(planet.region) ?? new Set<string>();
        regSet.add(lane.name);
        hyperlanesByRegion.set(planet.region, regSet);
      }
      const ctrl = planetControllerMap.get(pid) ?? state.factionId;
      factionTally.set(ctrl, (factionTally.get(ctrl) ?? 0) + 1);
      const facSet = hyperlaneCrossingsByFaction.get(ctrl) ?? new Set<string>();
      facSet.add(lane.id);
      hyperlaneCrossingsByFaction.set(ctrl, facSet);

      if (!canonLocked && activeSiegePlanetIds.has(pid)) {
        siegesOnRoute += 1;
      }
      if (!canonLocked && overrides[pid]) {
        flippedStopsOnRoute += 1;
      }
    }

    let dominantFactionId = state.factionId;
    let maxFactionStops = -1;
    for (const [fid, count] of factionTally.entries()) {
      if (count > maxFactionStops) {
        maxFactionStops = count;
        dominantFactionId = fid;
      }
    }

    const dominantFaction = factionById.get(dominantFactionId);
    const dominantRep = state.factionRep[dominantFactionId] ?? 0;
    const dominantStanding = getReputationStanding(dominantRep);
    const dominantPosture: DiplomaticPosture =
      dominantFactionId === state.factionId
        ? 'allied'
        : routePlanets.map(p=>localDiplomaticPacts(state,p.id,catalog)[dominantFactionId]).find(p=>p!==undefined)??'neutral';

    const regions = Array.from(regionSet);
    const avgRegionHazard =
      regions.length > 0
        ? regions.reduce((sum, r) => sum + (REGION_BASE_HAZARD[r] ?? 32), 0) / regions.length
        : 32;

    const patrolCovered =
      hasFlagship &&
      !logistics.mothballed &&
      patrolDirectiveId !== 'standby_reserve' &&
      matchesSectorText(patrolSector ?? undefined, [
        lane.name,
        ...regions,
        ...routePlanets.map((p) => p.name),
      ]);

    const postureHazardDelta =
      dominantPosture === 'war'
        ? 26
        : dominantPosture === 'allied' || dominantPosture === 'trade_pact'
          ? -14
          : dominantPosture === 'ceasefire'
            ? -4
            : 0;
    const repHazardDelta = dominantRep >= 35 ? -8 : dominantRep <= -25 ? 14 : 0;
    const escortMitigation =
      (patrolCovered ? 16 : 0) +
      Math.round(crew.convoySafetyPct * 0.45) +
      (!logistics.mothballed && hasFlagship ? Math.round((logistics.combatReadiness / 100) * 8) : 0);

    const riskScore = Math.round(
      clamp(
        avgRegionHazard +
          siegesOnRoute * 18 +
          Math.min(18, flippedStopsOnRoute * 6) +
          postureHazardDelta +
          repHazardDelta -
          escortMitigation,
        6,
        96
      )
    );
    const riskLevel = classifyRiskLevel(riskScore);

    const laneRuns = exp.convoyHistory.filter((r) => r.hyperlaneId === lane.id);
    const totalNetProfit = laneRuns.reduce((sum, r) => sum + r.profitCredits, 0);
    const lastRunYear = laneRuns.length > 0 ? laneRuns[0].year : null;

    const pactBonus =
      dominantPosture === 'trade_pact' || dominantPosture === 'allied'
        ? 0.14
        : dominantPosture === 'war'
          ? -0.22
          : 0;
    const repBonus = clamp(dominantRep / 400, -0.15, 0.15);
    const rumorBonus = activeConvoyRumor ? activeConvoyRumor.discountPct / 100 : 0;
    const marginMultiplier = Number(
      clamp(warEcon.legalCargoMultiplier + pactBonus + repBonus + rumorBonus, 0.65, 1.95).toFixed(2)
    );

    const recommendedEscort: 'none' | 'gunship' | 'corvette' =
      riskScore >= 52 ? 'corvette' : riskScore >= 28 ? 'gunship' : 'none';

    const originName = routePlanets[0]?.name ?? lane.planets[0] ?? 'Origin';
    const terminusName =
      routePlanets[routePlanets.length - 1]?.name ?? lane.planets[lane.planets.length - 1] ?? 'Terminus';

    return {
      id: lane.id,
      name: lane.name,
      color: lane.color,
      originName,
      terminusName,
      stopCount: lane.planets.length,
      planetIds: lane.planets,
      regions,
      dominantFactionId,
      dominantFactionName: dominantFaction?.shortName ?? dominantFaction?.name ?? dominantFactionId,
      dominantStanding,
      dominantRep,
      dominantPosture,
      siegesOnRoute,
      riskLevel,
      riskScore,
      marginMultiplier,
      completedRuns: laneRuns.length,
      totalNetProfit,
      lastRunYear,
      patrolCovered,
      recommendedEscort,
      convoyEligible: convoyGate.allowed,
      convoyLockReason: convoyGate.allowed ? null : convoyGate.reason ?? null,
    };
  });

  const standings: FactionTradeStandingRow[] = activeFactions.map((fac) => {
    const isAligned = state.factionId === fac.id;
    const rep = state.factionRep[fac.id] ?? 0;
    const standing = getReputationStanding(rep);
    const posture: DiplomaticPosture = isAligned
      ? 'allied'
      : localDiplomaticPacts(state,state.currentPlanetId,catalog)[fac.id]??'neutral';

    const controlledWorlds = worldCountByFaction.get(fac.id) ?? 0;
    const hyperlaneCrossings = hyperlaneCrossingsByFaction.get(fac.id)?.size ?? 0;

    // Positive tariffDeltaPct = net freight bonus/discount; negative = customs surcharge
    const baseTariff =
      posture === 'war'
        ? -30
        : posture === 'trade_pact' || posture === 'allied'
          ? 15
          : posture === 'ceasefire'
            ? 4
            : 0;
    const repTariff = Math.round(clamp(rep / 5, -15, 15));
    const tariffDeltaPct = Math.round(
      clamp(baseTariff + repTariff + Math.round((warEcon.legalCargoMultiplier - 1) * 40), -45, 40)
    );

    const corridorStatus: TradeCorridorStatus =
      posture === 'war'
        ? 'Blockaded'
        : posture === 'allied' || posture === 'trade_pact' || rep >= 35
          ? 'Open Corridor'
          : rep <= -20
            ? 'High Tariff'
            : 'Standard Customs';

    const diplomacyOpts = !isAligned ? getFactionDiplomacyOptions(state, fac.id, catalog) : [];
    const targetOpt =
      posture === 'war'
        ? diplomacyOpts.find((o) => o.id === 'ceasefire')
        : posture !== 'trade_pact' && posture !== 'allied'
          ? diplomacyOpts.find((o) => o.id === 'trade_pact')
          : undefined;

    return {
      factionId: fac.id,
      name: fac.name,
      shortName: fac.shortName ?? fac.name,
      isAligned,
      rep,
      standing,
      posture,
      controlledWorlds,
      hyperlaneCrossings,
      tariffDeltaPct,
      corridorStatus,
      recommendedActionId: targetOpt?.id ?? null,
      recommendedActionLabel:
        targetOpt?.id === 'ceasefire'
          ? 'Broker Ceasefire'
          : targetOpt?.id === 'trade_pact'
            ? 'Open Trade Pact'
            : null,
      recommendedActionUnlocked: Boolean(targetOpt?.unlocked),
      recommendedActionCost: targetOpt?.costCredits ?? 0,
      recommendedActionLockReason: targetOpt?.lockReason ?? null,
    };
  });

  // Group catalog worlds by canonical region
  const regionMap = new Map<
    string,
    {
      worldCount: number;
      activeSieges: number;
      factionTally: Map<string, number>;
      planetNames: string[];
    }
  >();

  for (const planet of catalog.planets) {
    const reg = planet.region || 'Outer Rim';
    const bucket = regionMap.get(reg) ?? {
      worldCount: 0,
      activeSieges: 0,
      factionTally: new Map<string, number>(),
      planetNames: [],
    };
    bucket.worldCount += 1;
    bucket.planetNames.push(planet.name);
    if (activeSiegePlanetIds.has(planet.id)) {
      bucket.activeSieges += 1;
    }
    const ctrl = planetControllerMap.get(planet.id) ?? state.factionId;
    bucket.factionTally.set(ctrl, (bucket.factionTally.get(ctrl) ?? 0) + 1);
    regionMap.set(reg, bucket);
  }

  const orderedRegions = Array.from(regionMap.keys()).sort((a, b) => {
    const ia = REGION_ORDER.indexOf(a);
    const ib = REGION_ORDER.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b);
  });

  const currentPlanet = planetById.get(state.currentPlanetId);

  const regions: RegionalEscortReadinessRow[] = orderedRegions.map((region) => {
    const bucket = regionMap.get(region)!;
    let dominantFactionId = state.factionId;
    let maxWorlds = -1;
    for (const [fid, count] of bucket.factionTally.entries()) {
      if (count > maxWorlds) {
        maxWorlds = count;
        dominantFactionId = fid;
      }
    }
    const domFac = factionById.get(dominantFactionId);
    const laneNames = Array.from(hyperlanesByRegion.get(region) ?? []);
    const baseHazard = REGION_BASE_HAZARD[region] ?? 36;

    const directRegionalPatrol =
      hasFlagship &&
      !logistics.mothballed &&
      patrolDirectiveId !== 'standby_reserve' &&
      matchesSectorText(patrolSector ?? undefined, [region]);

    const corridorOverlapPatrol =
      !directRegionalPatrol &&
      hasFlagship &&
      !logistics.mothballed &&
      patrolDirectiveId !== 'standby_reserve' &&
      matchesSectorText(patrolSector ?? undefined, laneNames);

    const fleetPatrollingHere = directRegionalPatrol || corridorOverlapPatrol;

    const playerInRegion = currentPlanet?.region === region;
    const domRep = state.factionRep[dominantFactionId] ?? 0;
    const domPosture: DiplomaticPosture =
      dominantFactionId === state.factionId
        ? 'allied'
        : catalog.planets.filter(p=>p.region===region).map(p=>localDiplomaticPacts(state,p.id,catalog)[dominantFactionId]).find(p=>p!==undefined)??'neutral';

    const baseSecurity = 72 - Math.round(baseHazard * 0.55);
    const fleetContribution = !hasFlagship
      ? 0
      : logistics.mothballed
        ? -14
        : Math.round((logistics.combatReadiness / 100) * fleetEscortCapacity) +
          (directRegionalPatrol
            ? patrolActiveBonus + 12
            : corridorOverlapPatrol
              ? Math.round(patrolActiveBonus * 0.6) + 5
              : playerInRegion
                ? 8
                : 0);
    const diplomaticBonus =
      domPosture === 'allied' || domPosture === 'trade_pact'
        ? 10
        : domPosture === 'war'
          ? -18
          : domRep >= 30
            ? 5
            : domRep <= -25
              ? -10
              : 0;
    const crewBonus = Math.round(crew.convoySafetyPct * 0.35);
    const siegePenalty = bucket.activeSieges * 18;

    const readinessScore = Math.round(
      clamp(baseSecurity + fleetContribution + diplomaticBonus + crewBonus - siegePenalty, 5, 100)
    );
    const readinessBand = classifyEscortBand(readinessScore, hasFlagship && logistics.mothballed);

    const deploymentLabel = !hasFlagship
      ? 'No Task Force'
      : logistics.mothballed
        ? 'Drydock Mothballed'
        : fleetPatrollingHere
          ? `Active · ${patrolDef?.name ?? 'Sector Patrol'}`
          : playerInRegion
            ? 'Flagship In Sector'
            : 'Remote Reserve';

    const recommendedDirective: FleetPatrolDirectiveId =
      bucket.activeSieges > 0 || baseHazard >= 48 ? 'anti_piracy_sweep' : 'trade_guard';
    const recommendedEscort: 'none' | 'gunship' | 'corvette' =
      readinessScore < 45 || bucket.activeSieges > 0
        ? 'corvette'
        : readinessScore < 72
          ? 'gunship'
          : 'none';

    return {
      region,
      worldCount: bucket.worldCount,
      dominantFactionId,
      dominantFactionName: domFac?.shortName ?? domFac?.name ?? dominantFactionId,
      activeSieges: bucket.activeSieges,
      hyperlaneCount: laneNames.length,
      hyperlaneNames: laneNames,
      fleetPatrollingHere,
      readinessScore,
      readinessBand,
      recommendedDirective,
      recommendedEscort,
      deploymentLabel,
      canDeployPatrol: canManageFleet && !logistics.mothballed,
      deployLockReason: logistics.mothballed
        ? 'Mobilize fleet from drydock first.'
        : fleetLockReason,
    };
  });

  const totalConvoyRuns = exp.convoyHistory.length;
  const lifetimeConvoyProfit = exp.convoyHistory.reduce((sum, r) => sum + r.profitCredits, 0);
  const securedRouteCount = routes.filter((r) => r.riskLevel === 'Low' || r.riskLevel === 'Moderate').length;
  const contestedRouteCount = routes.filter((r) => r.riskLevel === 'Elevated' || r.riskLevel === 'Contested').length;
  const averageEscortReadiness =
    regions.length > 0
      ? Math.round(regions.reduce((sum, r) => sum + r.readinessScore, 0) / regions.length)
      : 0;

  return {
    summary: {
      hasFlagship,
      flagshipCallsign: fc?.callsign ?? null,
      activeWarships: logistics.activeWarships,
      activeSquadrons: logistics.activeSquadrons,
      combatReadiness: logistics.combatReadiness,
      readinessLabel: hasFlagship ? logistics.readinessLabel : 'No Fleet',
      mothballed: logistics.mothballed,
      effectiveAnnualUpkeep: logistics.effectiveAnnualUpkeep,
      mobilizationCost: logistics.mobilizationCost,
      refitToFullCost: logistics.refitToFullCost,
      patrolDirectiveId,
      patrolDirectiveName: patrolDef?.name ?? (hasFlagship ? 'Unassigned' : 'No Commission'),
      patrolSector,
      canManageFleet,
      fleetLockReason,
      totalConvoyRuns,
      lifetimeConvoyProfit,
      activeTradePacts: warEcon.activeTradePacts,
      legalCargoMultiplier: warEcon.legalCargoMultiplier,
      securedRouteCount,
      contestedRouteCount,
      averageEscortReadiness,
    },
    routes,
    standings,
    regions,
  };
}

export function filterSupplyChainRoutes(
  routes: SupplyChainRouteRow[],
  query: string,
  riskFilter: 'all' | 'safe' | 'contested'
): SupplyChainRouteRow[] {
  const q = query.trim().toLowerCase();
  return routes.filter((route) => {
    if (riskFilter === 'safe' && (route.riskLevel === 'Elevated' || route.riskLevel === 'Contested')) {
      return false;
    }
    if (riskFilter === 'contested' && (route.riskLevel === 'Low' || route.riskLevel === 'Moderate')) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      route.name,
      route.originName,
      route.terminusName,
      route.dominantFactionName,
      ...route.regions,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function filterRegionalReadiness(
  regions: RegionalEscortReadinessRow[],
  query: string,
  bandFilter: 'all' | 'ready' | 'attention'
): RegionalEscortReadinessRow[] {
  const q = query.trim().toLowerCase();
  return regions.filter((row) => {
    if (bandFilter === 'ready' && row.readinessBand !== 'Secured' && row.readinessBand !== 'Ready') {
      return false;
    }
    if (
      bandFilter === 'attention' &&
      row.readinessBand !== 'Strained' &&
      row.readinessBand !== 'Exposed' &&
      row.readinessBand !== 'Mothballed'
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [row.region, row.dominantFactionName, ...row.hyperlaneNames]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
