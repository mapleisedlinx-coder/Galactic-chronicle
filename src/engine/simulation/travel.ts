import {regionalCausesAt} from '../regionalCauses';
import {difficultyPolicy} from '../difficulty';
import {lifeDecisionBusy} from '../lifeAvailability';
import {replayActionRng} from '../replay/model';
import { noteSettlementArrival } from '../settlements';
import { settlementEconomy } from '../settlements/model';
import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { lanternFare } from '../lanternInquiry';
import { passage } from '../commandAndKin';
import { logArrival } from '../travelLog';
import { fareDiscount } from '../odyssey';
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
import {isAdultCompanion,isLivingSpouseRelationship} from '../personal/relationships';

// UNKNOWN_REGIONS_MAX_HYPERDRIVE & getBestHyperdriveShip live in ./enginePrimitives and ./catalogIndex.

/**
 * Builds a complete, data-driven quick-travel summary distinguishing the player's
 * current location from planets reachable via personal hyperdrive vs. commercial passage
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
  const travelBlocked = lifeDecisionBusy(state)||!!state.pendingProceduralEvent;

  let reachableCount = 0;
  let shipDirectCount = 0;
  let commercialCount = 0;
  let lockedCount = 0;

  const quote = passageQuote(state, catalog, hasHyperdrive);
  const soloTravelGate=checkSoloTravelAccess(state.age);
  const entries: QuickTravelPlanetEntry[] = (catalog.planets ?? []).map((planet) => {
    const isHomeBase = homeBasePlanet?.id === planet.id;
    const controllerId = getEffectivePlanetController(state, planet.id, catalog);
    const controllerName = getFactionById(catalog, controllerId)?.shortName ?? controllerId;
    const isUnknownRegion = planet.region.toLowerCase().includes('unknown');
    const fare = isHomeBase ? 0 : quote(planet.id);

    let status: QuickTravelReachStatus;
    let reachableByFleet = true;
    let travelModeLabel = 'Current location';
    let lockReason: string | null = null;

    if (isHomeBase) {
      status = 'home_base';
      travelModeLabel = 'Current location';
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

    const restriction=regionalPassengerRestriction(state,planet.id);
    if(!isHomeBase&&restriction)travelModeLabel+=' · '+restriction.label+' (+'+restriction.surchargePct+'% passage)';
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
/** Passage surcharge is quoted once, for the actual origin/destination
 * closure. An existing martial siege fare is already priced by regime rules. */
export function regionalPassengerRestriction(state:CharacterState,destinationId:string):{causeId:string;planetId:string;label:string;surchargePct:number}|undefined{
 if(destinationId===state.currentPlanetId||state.sandboxRules?.challenge!=null)return;
 const cause=regionalCausesAt(state,destinationId).find(v=>v.blockade)??regionalCausesAt(state,state.currentPlanetId).find(v=>v.blockade);
 if(!cause)return;
 // A local siege is already reflected in the destination's canonical regime fare.
 if((state.activeSieges??[]).some(v=>v.planetId===destinationId&&(!v.eraId||v.eraId===state.eraId)))return;
 const p=difficultyPolicy(state);
 return {causeId:cause.id,planetId:cause.planet,label:cause.label,surchargePct:p.mode==='casual'?10:p.severe?25:p.demanding?20:15};
}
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
  const originPort=settlementEconomy(state,state.currentPlanetId).cargo;
  return (id: string) => {
    const regime = assessWorldRegime(state, id, catalog);
    // Completed local market/port infrastructure lowers actual passenger fares too.
    // Count origin and destination once and cap the public improvement discount.
    const portDiscount=Math.max(-6,originPort+settlementEconomy(state,id).cargo);
    const restriction=regionalPassengerRestriction(state,id);
    return Math.max(25, Math.round(base * (1 + regime.travelFareModifierPct / 100) * (1 + portDiscount/100) * (1+(restriction?.surchargePct??0)/100)));
  };
}

export function travelToPlanet(
  state: CharacterState,
  targetPlanetId: string,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,"travel:"+targetPlanetId)
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot travel while incarcerated.' };
  const soloTravelGate = checkSoloTravelAccess(state.age);
  if (!soloTravelGate.allowed) {
    return { state, success: false, message: soloTravelGate.reason! };
  }
  if (lifeDecisionBusy(state)||state.pendingProceduralEvent) {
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
  const restriction=regionalPassengerRestriction(state,planet.id);
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} credits for hyperspace passage.` };
  }

  const controllerId = getEffectivePlanetController(state, planet.id, catalog);
  const controller = getFactionById(catalog, controllerId);
  const transitMode = bestShip
    ? `aboard your ${bestShip.name} (Class ${bestShipEff?.hyperdriveRating ?? bestShip.hyperdrive_rating})`
    : 'via commercial starliner';
  const worldArrival = recordWorldArrivalOnTravel(state, planet.id, catalog);
  const activeRoommateId = state.dailyLife?.roommateRelationshipId ?? null;
  const accompanyingSpouse=state.relationships.find(rel=>rel.id===activeRoommateId&&isLivingSpouseRelationship(rel)&&isAdultCompanion(rel)&&rel.currentPlanetId===state.currentPlanetId);
  const entry: ChronicleEntry = {
    id: makeLogId('travel', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Arrived on ${planet.name} (${planet.region})`,
    body: `Jumped along the hyperlanes ${transitMode} to ${planet.name}, currently under ${controller?.shortName ?? controllerId} influence. Travel does not change your registered residence. ${restriction?'The quoted '+cost+' cr fare includes a '+restriction.surchargePct+'% '+restriction.label+' premium at '+restriction.planetId+'. ':''}${worldArrival.returnProse}${
      planet.force_nexus ? ' A potent Force Nexus resonates across this world.' : ''
    }${accompanyingSpouse?' '+accompanyingSpouse.name+' accompanied this journey.':''}`,
  };

  const landedRelationships = accompanyingSpouse
    ? state.relationships.map((rel) =>
        rel.id === accompanyingSpouse.id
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
  if (checkpoint.triggered) {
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
      credits: settled.state.credits - checkpoint.fineCredits,
      galactic_heat: clamp((settled.state.galactic_heat ?? 0) + checkpoint.heatDelta, 0, 100),
      stats: {
        ...settled.state.stats,
        morale: clamp(settled.state.stats.morale + checkpoint.moraleDelta, 0, 100),
      },
      chronicle: prependChronicle(checkpointLog, settled.state.chronicle),
    };
    checkpointNote = ` ${checkpoint.headline}.`;
  }

  return {
    success: true,
    message:
      settled.deliveredCount > 0
        ? `Arrived on ${planet.name} (-${cost.toLocaleString()} cr). ${settled.summaryNote}${checkpointNote}`
        : `Arrived on ${planet.name} (-${cost.toLocaleString()} cr).${checkpointNote}`,
    state: noteSettlementArrival(state,finalTravelState,catalog),
  };
}
