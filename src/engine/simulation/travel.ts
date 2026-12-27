import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { lanternFare } from '../lanternInquiry';
import { passage } from '../commandAndKin';
import { logArrival } from '../travelLog';
import { fareDiscount } from '../odyssey';
import { clearInspection, visitClinic } from '../bacta';
import {
  assessWorldRegime,
  getCombinedWorldCostDiscounts,
  recordWorldArrivalOnTravel,
} from '../worldStoryEngine';
import { evaluateTravelEraCheckpoint, getEraAdjustedTravelCost } from '../livingHistory';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  QuickTravelPlanetEntry,
  QuickTravelReachStatus,
  QuickTravelSummary,
  StarshipData,
} from '../types';
import { getEffectivePlanetController } from '../governance/timeline';
import { settleArrivingSmugglingContracts } from '../frontier/smuggling';
import { getEffectiveShipStats } from '../sandbox/starships';
import { computeActiveSenateLawEffects } from '../institutions/senate';
import { AGE_GATES, checkSoloTravelAccess } from '../ageAndRoleGates';
import { UNKNOWN_REGIONS_MAX_HYPERDRIVE, clamp, makeLogId } from '../enginePrimitives';
import {
  getBestHyperdriveShip,
  getCurrentPlanet,
  getFactionById,
  getPlanetById,
  getStarshipById,
} from '../catalogIndex';
import { isLivingSpouseRelationship } from '../deepLifeEngine';

// UNKNOWN_REGIONS_MAX_HYPERDRIVE & getBestHyperdriveShip live in ./enginePrimitives and ./catalogIndex.

/**
 * Builds a complete, data-driven quick-travel summary distinguishing the player's
 * current home base from planets reachable via personal hyperdrive vs. commercial passage
 * vs. ship-locked deep-space sectors (Unknown Regions require Class <= 1.8 hyperdrive).
 */
export function getQuickTravelSummary(
  state: CharacterState,
  catalog: GameCatalog
): QuickTravelSummary {
  const homeBasePlanet = getCurrentPlanet(state, catalog) ?? null;
  const ownedStarships = (state.ownedStarshipIds ?? [])
    .map((id) => getStarshipById(catalog, id))
    .filter((s): s is StarshipData => Boolean(s));
  const bestHyperdriveShip = getBestHyperdriveShip(state, catalog);
  const bestEffectiveHyperdrive = bestHyperdriveShip
    ? getEffectiveShipStats(state, bestHyperdriveShip).hyperdriveRating
    : null;
  const hasHyperdrive = Boolean(bestHyperdriveShip);
  const canReachUnknownRegions = Boolean(
    bestEffectiveHyperdrive !== null &&
      bestEffectiveHyperdrive <= UNKNOWN_REGIONS_MAX_HYPERDRIVE
  );
  const travelBlocked =
    !state.alive ||
    Boolean(state.prison) ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId);

  let reachableCount = 0;
  let shipDirectCount = 0;
  let commercialCount = 0;
  let lockedCount = 0;

  const quote = passageQuote(state, catalog, hasHyperdrive);
  const entries: QuickTravelPlanetEntry[] = (catalog.planets ?? []).map((planet) => {
    const isHomeBase = homeBasePlanet?.id === planet.id;
    const controllerId = getEffectivePlanetController(state, planet.id, catalog);
    const controllerName = getFactionById(catalog, controllerId)?.shortName ?? controllerId;
    const isUnknownRegion = planet.region.toLowerCase().includes('unknown');
    const fare = isHomeBase ? 0 : quote(planet.id);

    let status: QuickTravelReachStatus;
    let reachableByFleet = true;
    let travelModeLabel = 'Home Base';
    let lockReason: string | null = null;

    const soloTravelGate = checkSoloTravelAccess(state.age);

    if (isHomeBase) {
      status = 'home_base';
      travelModeLabel = 'Current Home Base';
    } else if (!soloTravelGate.allowed) {
      status = 'locked_ship';
      reachableByFleet = false;
      lockedCount += 1;
      travelModeLabel = `Requires Age ${AGE_GATES.SOLO_TRAVEL}+`;
      lockReason = soloTravelGate.reason;
    } else if (isUnknownRegion && !canReachUnknownRegions) {
      status = 'locked_ship';
      reachableByFleet = false;
      lockedCount += 1;
      travelModeLabel = `Requires Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} Hyperdrive`;
      lockReason = hasHyperdrive
        ? `${bestHyperdriveShip?.name} (Class ${bestEffectiveHyperdrive}) lacks navicomputer range for the Unknown Regions (needs Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} or faster, or install Hyperdrive Coils refit).`
        : `Commercial starliners do not chart the Unknown Regions. Commission a Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} or faster hyperdrive ship.`;
    } else if (state.credits < fare) {
      status = 'insufficient_credits';
      reachableCount += 1;
      if (hasHyperdrive) shipDirectCount += 1;
      else commercialCount += 1;
      travelModeLabel = hasHyperdrive
        ? `Personal Ship · ${fare} cr Fuel`
        : `Commercial Lane · ${fare} cr`;
      lockReason = `Need ${fare.toLocaleString()} credits`;
    } else if (hasHyperdrive) {
      status = 'ship_direct';
      reachableCount += 1;
      shipDirectCount += 1;
      travelModeLabel = `Personal Hyperdrive · ${fare} cr`;
    } else {
      status = 'commercial';
      reachableCount += 1;
      commercialCount += 1;
      travelModeLabel = `Commercial Passage · ${fare} cr`;
    }

    const canJumpNow =
      !isHomeBase &&
      !travelBlocked &&
      soloTravelGate.allowed &&
      reachableByFleet &&
      state.credits >= fare;

    return {
      planet,
      status,
      isHomeBase,
      reachableByFleet,
      canJumpNow,
      fare,
      controllerId,
      controllerName,
      travelModeLabel,
      lockReason,
    };
  });

  return {
    homeBasePlanet,
    ownedStarships,
    bestHyperdriveShip,
    hasHyperdrive,
    canReachUnknownRegions,
    reachableCount,
    shipDirectCount,
    commercialCount,
    lockedCount,
    entries,
  };
}

/**
 * Computes hyperlane transit cost. Owning any hyperdrive-equipped starship
 * drops jump costs to basic coaxium fuel (150 cr); otherwise commercial passage is 650 cr.
 */
export function getTravelCost(
  state: CharacterState,
  targetPlanetId: string,
  catalog: GameCatalog
): number {
  if (state.currentPlanetId === targetPlanetId) return 0;
  return passageQuote(state, catalog, Boolean(getBestHyperdriveShip(state, catalog)))(targetPlanetId);
}

// The map and the boarding action must agree. Calculate life-wide discounts once per map.
function passageQuote(state: CharacterState, catalog: GameCatalog, hyperdrive: boolean) {
  const eraFare = getEraAdjustedTravelCost(hyperdrive ? 150 : 650, state.eraId);
  const { travelFarePct } = computeActiveSenateLawEffects(state, catalog);
  const { travelDiscountPct } = getCombinedWorldCostDiscounts(state, state.currentPlanetId, catalog);
  const base = eraFare * (1 + travelFarePct / 100) * (1 - travelDiscountPct / 100)
    * (1 - fareDiscount(state.odyssey) / 100) * passage(state) * lanternFare(state);
  return (id: string) => {
    const regime = assessWorldRegime(state, id, catalog);
    return Math.max(25, Math.round(base * (1 + regime.travelFareModifierPct / 100)));
  };
}

export function travelToPlanet(
  state: CharacterState,
  targetPlanetId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot travel while incarcerated.' };
  const soloTravelGate = checkSoloTravelAccess(state.age);
  if (!soloTravelGate.allowed) {
    return { state, success: false, message: soloTravelGate.reason! };
  }
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    return { state, success: false, message: 'Resolve active galactic alert first.' };
  }
  const planet = getPlanetById(catalog, targetPlanetId);
  if (!planet) return { state, success: false, message: 'Destination planet not found.' };
  if (state.currentPlanetId === planet.id) {
    return { state, success: false, message: `Already stationed on ${planet.name}.` };
  }

  const bestShip = getBestHyperdriveShip(state, catalog);
  const bestShipEff = bestShip ? getEffectiveShipStats(state, bestShip) : null;
  if (
    planet.region.toLowerCase().includes('unknown') &&
    (!bestShip ||
      !bestShipEff ||
      bestShipEff.hyperdriveRating === null ||
      bestShipEff.hyperdriveRating > UNKNOWN_REGIONS_MAX_HYPERDRIVE)
  ) {
    return {
      state,
      success: false,
      message: `${planet.name} lies in the Unknown Regions and requires a personal starship with a Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} or faster hyperdrive.`,
    };
  }

  const cost = getTravelCost(state, planet.id, catalog);
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} credits for hyperspace passage.` };
  }

  const controllerId = getEffectivePlanetController(state, planet.id, catalog);
  const controller = getFactionById(catalog, controllerId);
  const transitMode = bestShip
    ? `aboard your ${bestShip.name} (Class ${bestShipEff?.hyperdriveRating ?? bestShip.hyperdrive_rating})`
    : 'via commercial starliner';
  const worldArrival = recordWorldArrivalOnTravel(state, planet.id, catalog);
  const entry: ChronicleEntry = {
    id: makeLogId('travel', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Relocated to ${planet.name} (${planet.region})`,
    body: `Jumped along the hyperlanes ${transitMode} to ${planet.name}, currently under ${controller?.shortName ?? controllerId} influence. ${worldArrival.returnProse}${
      planet.force_nexus ? ' A potent Force Nexus resonates across this world.' : ''
    }`,
  };

  const activeRoommateId = state.dailyLife?.roommateRelationshipId ?? null;
  const landedRelationships = activeRoommateId
    ? state.relationships.map((rel) =>
        rel.id === activeRoommateId && isLivingSpouseRelationship(rel)
          ? {
              ...rel,
              currentPlanetId: planet.id,
              currentHomeworld: planet.name,
            }
          : rel
      )
    : state.relationships;

  const landedState: CharacterState = {
    ...state,
    currentPlanetId: planet.id,
    credits: state.credits - cost,
    stats: { ...state.stats, morale: clamp(state.stats.morale + 3, 0, 100) },
    relationships: landedRelationships,
    worldStory: worldArrival.worldStory,
    chronicle: prependChronicle(entry, state.chronicle),
    expansionState: logArrival(state, planet.id, catalog),
  };
  const activeRouteId = state.frontier?.selectedRouteId ?? 'safe_core';
  const settled = settleArrivingSmugglingContracts(landedState, planet.id, activeRouteId, catalog);

  // Era-specific transit checkpoint / customs / purge patrol inspection
  const checkpoint = evaluateTravelEraCheckpoint(settled.state, planet.name, catalog, rng);
  let finalTravelState = settled.state;
  let checkpointNote = '';
  if (checkpoint.triggered && (checkpoint.fineCredits > 0 || checkpoint.heatDelta > 0))
    finalTravelState = clearInspection(settled.state);
  if (finalTravelState !== settled.state) {
    checkpointNote = ' Nera vouched for you. Customs waived the penalty.';
    finalTravelState = {...finalTravelState, chronicle:prependChronicle({
      id:makeLogId('nera',state.currentYear,state.age,settled.state.chronicle.length+2),
      age:state.age, year:state.currentYear, type:'life' as const, title:'A call from the clinic',
      body:'Nera Venn vouched for your cargo at '+planet.name+'. Customs waived the penalty. Her favor is repaid.',
    }, settled.state.chronicle)};
  } else if (checkpoint.triggered) {
    const checkpointLog: ChronicleEntry = {
      id: makeLogId('chk', state.currentYear, state.age, settled.state.chronicle.length + 2),
      year: state.currentYear,
      age: state.age,
      type: checkpoint.fineCredits > 0 || checkpoint.heatDelta > 0 ? 'warning' : 'life',
      title: checkpoint.headline,
      body: checkpoint.body,
    };
    finalTravelState = {
      ...settled.state,
      credits: Math.max(0, settled.state.credits - checkpoint.fineCredits),
      galactic_heat: clamp((settled.state.galactic_heat ?? 0) + checkpoint.heatDelta, 0, 100),
      stats: {
        ...settled.state.stats,
        morale: clamp(settled.state.stats.morale + checkpoint.moraleDelta, 0, 100),
      },
      chronicle: prependChronicle(checkpointLog, settled.state.chronicle),
    };
    checkpointNote = ` ${checkpoint.headline}.`;
  }

  const visited = visitClinic(finalTravelState);
  if (visited !== finalTravelState) checkpointNote += ' ' + visited.chronicle[0].title + ' · See your chronicle.';
  return {
    success: true,
    message:
      settled.deliveredCount > 0
        ? `Arrived on ${planet.name} (-${cost.toLocaleString()} cr). ${settled.summaryNote}${checkpointNote}`
        : `Arrived on ${planet.name} (-${cost.toLocaleString()} cr).${checkpointNote}`,
    state: visited,
  };
}
