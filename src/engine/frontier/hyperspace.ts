import {regionalPassengerRestriction,getTravelCost} from '../simulation/travel';
import {getEffectivePlanetController} from '../governance/timeline';
import {mintTransitEpisode,transitEpisode,passageReceipt,nextVoyageAttempt,recordVoyageAttempt,mobilityKey,mobilityRoute,sameMobilityTicket,type MobilityChoiceTicket} from '../mobilityTickets';
import {lifeDecisionBusy} from '../lifeAvailability';
import {replayActionRng} from '../replay/model';
import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import { logArrival } from '../travelLog';
import { canTakeFreeRoutine, markFreeRoutineUsed, spendActionPoint } from '../actionPoints';
import { recordWorldArrivalOnTravel } from '../worldStoryEngine';
import { noteSettlementArrival } from '../settlements';
import type {
  CharacterState,
  FrontierChoiceEffects,
  GameCatalog,
  HyperlaneRouteId,
  HyperspaceEncounterChoiceDef,
  HyperspaceEncounterDef,
} from '../types';
import { getActiveRoommate } from '../dailyLife';
import { checkSoloTravelAccess } from '../ageAndRoleGates';
import { getBestHyperdriveShip, getPlanetById } from '../catalogIndex';
import { getEffectiveShipStats } from '../sandbox/starships';
import { UNKNOWN_REGIONS_MAX_HYPERDRIVE } from '../enginePrimitives';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { applyScaledStatMods } from '../statGrowth';
import {
  applyFactionRepDelta,
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveFleetFormationBonuses,
  getFrontierData,
  getHyperlaneRoutes,
  makeChronicle,
} from './state';
import { getActiveModularShipBonuses } from './shipLoadout';
import { settleArrivingSmugglingContracts } from './smuggling';

// ============================================================================
// 3. INTERACTIVE HYPERSPACE VOYAGES & ENCOUNTERS
// ============================================================================
export function computeRouteAdjustedFare(
  baseFare: number,
  state: CharacterState,
  routeId: HyperlaneRouteId,
  catalog?: GameCatalog
): number {
  return prepareRouteFare(state,routeId,catalog)(baseFare);
}
function prepareRouteFare(state:CharacterState,routeId:HyperlaneRouteId,catalog?:GameCatalog) {
  const route = getHyperlaneRoutes(catalog).find((r) => r.id === routeId);
  const amenity = getActiveCabinAmenity(state, catalog);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const routeMult = route?.fareMultiplier ?? 1;
  const tinkerDiscount = amenity?.id === 'tinker_bench' ? 0.85 : 1;
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );
  const coilsDiscount = hasCoaxiumCoils ? 0.85 : 1;
  const engineFocusDiscount =
    (state.ownedStarshipIds ?? []).length > 0 && ensureFrontierState(state).reactorFocus === 'engines'
      ? 0.9
      : 1;
  return (baseFare:number)=>Math.max(
    0,
    Math.round(
      baseFare *
        routeMult *
        tinkerDiscount *
        coilsDiscount *
        engineFocusDiscount *
        formationBonuses.fuelFareMultiplier
    )
  );
}

export interface ResolvedHyperspaceEncounterView {
  encounterId: string;
  title: string;
  category: HyperspaceEncounterDef['category'];
  destinationPlanetId: string;
  destinationPlanetName: string;
  routeName: string;
  prompt: string;
  hasContraband: boolean;
  recovery?: boolean;
  choices: Array<
    HyperspaceEncounterChoiceDef & {
      checkChancePct: number | null;
      canAfford: boolean;
      ticket: MobilityChoiceTicket;
    }
  >;
}

/** Same route, affordability, age and AP rules for UI previews and the actual voyage. */
export function createVoyageQuoter(state:CharacterState,routeId:HyperlaneRouteId,catalog:GameCatalog) {
  const fareFor=prepareRouteFare(state,routeId,catalog);
  const travelCheck=canTakeFreeRoutine(state,'travel');
  const age=checkSoloTravelAccess(state.age);
  const ship=getBestHyperdriveShip(state,catalog);
  const hyperdrive=ship?getEffectiveShipStats(state,ship).hyperdriveRating:null;
  const pending=lifeDecisionBusy(state)||!!state.pendingProceduralEvent;
  const attempt=nextVoyageAttempt(state);
  const originController=getEffectivePlanetController(state,state.currentPlanetId,catalog);
  const contraband=ensureFrontierState(state).activeContracts.filter(c=>c?.isContraband&&typeof c.id==='string').map(c=>c.id).sort();
  const bad=(reason:string,fare=0,apCost=0)=>({allowed:false,fare,apCost,reason});
  return (destinationPlanetId:string,baseFare:number):VoyageQuote=>{
    if(!getHyperlaneRoutes(catalog).some(r=>r.id===routeId))return bad('Unknown hyperlane route.');
    if(!Number.isSafeInteger(baseFare)||baseFare<0)return bad('Invalid passage fare.');
    const dest=getPlanetById(catalog,destinationPlanetId);
    if(!dest||!getPlanetById(catalog,state.currentPlanetId))return bad('Both actual passage worlds must be known.');
    if(dest.id===state.currentPlanetId)return bad(`Already stationed on ${dest.name}.`);
    const fare=fareFor(baseFare);
    if(!state.alive||state.prison)return bad('Cannot enter hyperspace right now.',fare,travelCheck.costAp);
    if(!age.allowed)return bad(age.reason!,fare,travelCheck.costAp);
    if(pending)return bad('Finish the current decision or voyage first.',fare,travelCheck.costAp);
    if([dest,getPlanetById(catalog,state.currentPlanetId)!].some(p=>p.region.toLowerCase().includes('unknown'))&&(hyperdrive===null||hyperdrive>UNKNOWN_REGIONS_MAX_HYPERDRIVE))
      return bad(`Requires Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} or faster hyperdrive for the Unknown Regions.`,fare,travelCheck.costAp);
    if(state.credits<fare)return bad(`Need ${fare.toLocaleString()} credits for ${dest.name} passage.`,fare,travelCheck.costAp);
    if(attempt===null)return bad('The current year has reached the voyage attempt limit.',fare,travelCheck.costAp);
    if(!travelCheck.allowed)return bad(travelCheck.message??'Need 1 AP for an additional voyage this year.',fare,travelCheck.costAp);
    return {allowed:true,fare,apCost:travelCheck.costAp,reason:null,ticket:{owner:state.id,worldline:mobilityRoute(state),era:state.eraId,year:state.currentYear,origin:state.currentPlanetId,destination:dest.id,attempt,route:routeId,selectedRoute:ensureFrontierState(state).selectedRouteId,baseFare,fare,apCost:travelCheck.costAp,terms:JSON.stringify([state.age,state.factionId,originController,getEffectivePlanetController(state,dest.id,catalog),regionalPassengerRestriction(state,dest.id)??null,hyperdrive,state.galactic_heat,contraband,travelCheck.costAp])}};
  };
}

export type VoyageTicket={owner:string;worldline:string;era:string;year:number;origin:string;destination:string;attempt:number;route:HyperlaneRouteId;selectedRoute:HyperlaneRouteId;baseFare:number;fare:number;apCost:number;terms:string};
export type VoyageQuote={allowed:boolean;fare:number;apCost:number;reason:string|null;ticket?:VoyageTicket};
export function quoteHyperspaceVoyage(state:CharacterState,destinationPlanetId:string,baseFare:number,routeId:HyperlaneRouteId,catalog:GameCatalog):VoyageQuote {
  if(!getPlanetById(catalog,destinationPlanetId)||baseFare!==getTravelCost(state,destinationPlanetId,catalog))
    return {allowed:false,fare:0,apCost:0,reason:'The displayed fare is outdated or invalid. Review the current passage quote.'};
  return createVoyageQuoter(state,routeId,catalog)(destinationPlanetId,baseFare);
}
export function boardQuotedVoyage(state:CharacterState,ticket:VoyageTicket,catalog:GameCatalog,rng?:RngFn){
  if(!ticket||typeof ticket!=='object')return {state,success:false,triggeredEncounter:false,message:'Choose a current passage quote.'};
  const q=quoteHyperspaceVoyage(state,ticket.destination,ticket.baseFare,ticket.route,catalog);
  if(!q.allowed||!q.ticket||Object.keys(q.ticket).some(key=>q.ticket![key as keyof VoyageTicket]!==ticket[key as keyof VoyageTicket]))
    return {state,success:false,triggeredEncounter:false,message:q.reason??'Passage terms changed. Review the current quote.'};
  return initiateHyperspaceVoyage(state,ticket.destination,ticket.baseFare,ticket.route,catalog,rng);
}

export function initiateHyperspaceVoyage(
  state: CharacterState,
  destinationPlanetId: string,
  baseFare: number,
  routeId: HyperlaneRouteId,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,'voyage:'+destinationPlanetId+':'+routeId)
): {
  state: CharacterState;
  success: boolean;
  triggeredEncounter: boolean;
  message: string;
} {
  const quote=quoteHyperspaceVoyage(state,destinationPlanetId,baseFare,routeId,catalog);
  if(!quote.allowed) return {state,success:false,triggeredEncounter:false,message:quote.reason!};
  const dest=getPlanetById(catalog,destinationPlanetId)!;
  const fare=quote.fare;
  const travelApCost=quote.apCost;
  const attempt=quote.ticket!.attempt;
  const postApState =
    travelApCost > 0
      ? spendActionPoint(state, 'hyperspace_voyage', travelApCost).state
      : markFreeRoutineUsed(state, 'travel');
  const restriction=regionalPassengerRestriction(state,destinationPlanetId);
  const travelTag = (travelApCost === 0 ? 'Annual Voyage · 0 AP' : 'Extra Voyage · 1 AP')+(restriction?' · '+restriction.label+' premium included':'');

  const frontier = ensureFrontierState(state);
  const route = getHyperlaneRoutes(catalog).find((r) => r.id === routeId);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const modularBonuses = getActiveModularShipBonuses(state, catalog);
  const hasContraband = frontier.activeContracts.some((c) => c?.isContraband);
  const hasSmugglingBaffles = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
  );
  const data = getFrontierData(catalog);
  const eligibleEncounters = (data?.hyperspaceEncounters ?? []).filter((enc) =>
    enc.routes.includes(routeId)
  );

  const chance = clamp(
    Math.round(
      ((route?.encounterChance ?? 0.3) +
        formationBonuses.encounterChanceDelta +
        modularBonuses.encounterChanceDelta +
        (hasContraband ? (hasSmugglingBaffles ? 0.05 : 0.15) : 0)) *
        100
    ),
    5,
    95
  ) / 100;

  if (eligibleEncounters.length > 0 && rng() < chance) {
    const picked = eligibleEncounters[Math.floor(rng() * eligibleEncounters.length) % eligibleEncounters.length];
    return {
      state: {
        ...postApState,
        credits: state.credits - fare,
        frontier: {
          ...frontier,
          selectedRouteId: routeId,
          voyageAttempts: recordVoyageAttempt(state,attempt),
          pendingTransit: {
            destinationPlanetId: dest.id,
            destinationPlanetName: dest.name,
            routeId,
            encounterId: picked.id,
            fareCredits: fare,
            hasContraband,
            episode:mintTransitEpisode(state,dest.id,routeId,picked.id,fare,travelApCost,attempt),
          },
        },
      },
      success: true,
      triggeredEncounter: true,
      message: `Hyperspace alert en route to ${dest.name}: ${picked.title}! (${travelTag})`,
    };
  }

  // Smooth jump -> arrive immediately & settle any contracts
  const worldArrival = recordWorldArrivalOnTravel(state, dest.id, catalog);
  const receipt=passageReceipt(state,dest.id,worldArrival.visit,routeId,attempt,fare,travelApCost,'landed');
  let nextState: CharacterState = {
    ...postApState,
    currentPlanetId: dest.id,
    expansionState: logArrival(postApState, dest.id, catalog,receipt),
    credits: state.credits - fare,
    galactic_heat: clamp(
      state.galactic_heat +
        (route?.heatDeltaOnRun ?? 0) +
        formationBonuses.heatDeltaOnRun +
        modularBonuses.heatDeltaOnRun,
      0,
      100
    ),
    stats: { ...state.stats, morale: clamp(state.stats.morale + worldArrival.landingMorale, 0, 100) },
    worldStory: worldArrival.worldStory,
    frontier: {
      ...frontier,
      selectedRouteId: routeId,
      voyageAttempts:recordVoyageAttempt(state,attempt),lastVoyageReceipt:receipt,
      pendingTransit: null,
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'travel_route',
        'life',
        `Hyperspace Arrival: ${dest.name}`,
        `Flew ${frontier.flagshipName} along the ${route?.name ?? 'hyperlanes'} to ${dest.name} (-${fare.toLocaleString()} cr · ${travelTag}). ${worldArrival.returnProse}`
      ), state.chronicle),
  };

  const settled = settleArrivingSmugglingContracts(nextState, dest.id, routeId, catalog);
  nextState = settled.state;
  const msg =
    settled.deliveredCount > 0
      ? `Arrived on ${dest.name} (-${fare.toLocaleString()} cr · ${travelTag}). ${settled.summaryNote}`
      : `Smooth jump to ${dest.name} via ${route?.name ?? 'hyperlanes'} (-${fare.toLocaleString()} cr · ${travelTag}).`;

  return {
    state: noteSettlementArrival(state,nextState,catalog),
    success: true,
    triggeredEncounter: false,
    message: msg,
  };
}

export function getActiveHyperspaceEncounterView(
  state: CharacterState,
  catalog?: GameCatalog
): ResolvedHyperspaceEncounterView | null {
  const frontier = ensureFrontierState(state);
  const pending = frontier.pendingTransit;
  if (!pending) return null;
  const data = getFrontierData(catalog);
  const enc = data?.hyperspaceEncounters.find((e) => e.id === pending.encounterId);
  const route = data?.routeProfiles.find((r) => r.id === pending.routeId);
  const episode=transitEpisode(state,pending);
  const dest=catalog?.planets.find(p=>p.id===pending.destinationPlanetId);
  const ship=catalog?getBestHyperdriveShip(state,catalog):undefined;
  const hyperdrive=ship?getEffectiveShipStats(state,ship).hyperdriveRating:null;
  const origin=catalog?.planets.find(p=>p.id===state.currentPlanetId);
  const valid=!!episode&&!!dest&&!!origin&&!!route&&!!enc?.routes.includes(pending.routeId)&&state.alive&&!state.prison&&checkSoloTravelAccess(state.age).allowed&&!state.worldStory?.pendingArrival&&(![dest,origin].some(p=>p.region.toLowerCase().includes('unknown'))||(hyperdrive!==null&&hyperdrive<=UNKNOWN_REGIONS_MAX_HYPERDRIVE));
  const key=episode?mobilityKey(episode):JSON.stringify(['transit-recovery',state.id,mobilityRoute(state),state.eraId,state.currentYear,state.currentPlanetId]);
  const cancel={id:'voyage_cancel',label:'End the interrupted voyage',successText:'Stay at the actual departure location. The original fare is not refunded.',failText:'Stay at the departure location.',successEffects:{},failEffects:{},checkChancePct:null,canAfford:true,ticket:{episode:key,choiceId:'voyage_cancel',terms:JSON.stringify([state.currentPlanetId,state.alive,!!state.prison,state.age])}};
  if(!valid||!enc||!dest)return {encounterId:'transit-recovery',title:'Recover interrupted voyage',category:'story',destinationPlanetId:state.currentPlanetId,destinationPlanetName:catalog?.planets.find(p=>p.id===state.currentPlanetId)?.name??'Current location',routeName:'Interrupted passage',prompt:'The voyage no longer matches your current life or a lawful destination. Clear it without landing or receiving a refund or reward.',hasContraband:false,recovery:true,choices:[cancel]};

  const amenity = getActiveCabinAmenity(state, catalog);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const hasAstrolabe = frontier.ownedRelicIds.includes('relic_rakata_astrolabe');
  const crewList = state.shipCrew ?? [];
  const crewName = crewList[0]?.name ?? getActiveRoommate(state)?.name ?? 'your co-pilot';
  const crewBonus = Math.min(12, crewList.length * 4);
  const checkBonuses = getLoadoutCheckBonuses(state);
  const hasSmugglingBaffles = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
  );
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );
  const hasQuadTurrets = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('quad_turrets')
  );
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );

  const interp = (txt: string) =>
    txt
      .replace(/\{ship\}/g, frontier.flagshipName)
      .replace(/\{planet\}/g, dest.name)
      .replace(/\{crew\}/g, crewName);

  return {
    encounterId: enc.id,
    title: interp(enc.title),
    category: enc.category,
    destinationPlanetId: pending.destinationPlanetId,
    destinationPlanetName: dest.name,
    routeName: route?.name ?? pending.routeId,
    prompt: interp(enc.prompt),
    hasContraband: frontier.activeContracts.some(c=>c?.isContraband),
    choices: [...enc.choices.map((choice) => {
      let checkChancePct: number | null = null;
      if (choice.statCheck) {
        const statKey = choice.statCheck.stat;
        const statVal =
          (state.stats[statKey] ?? 30) +
          checkBonuses.all +
          (statKey === 'combat'
            ? checkBonuses.combat
            : statKey === 'intellect'
              ? checkBonuses.intellect
              : statKey === 'charisma'
                ? checkBonuses.charisma
                : 0);
        const modularBonuses = getActiveModularShipBonuses(state, catalog);
        let bonus = crewBonus;
        if (choice.usesSmugglerHold) {
          bonus +=
            (amenity?.smugglingEvadeBonus ?? 0) +
            (hasSmugglingBaffles ? 12 : 0) +
            formationBonuses.smugglingEvadeBonus +
            modularBonuses.smugglingEvadeBonus;
        }
        if (choice.usesDiplomacy) {
          bonus += (amenity?.transitDiplomacyBonus ?? 0) + formationBonuses.transitDiplomacyBonus;
        }
        if (statKey === 'intellect' && hasAstrolabe) bonus += 10;
        if (statKey === 'intellect' && amenity?.id === 'tinker_bench') bonus += 10;
        if (statKey === 'intellect' && hasCoaxiumCoils) bonus += 10;
        if (statKey === 'intellect') bonus += formationBonuses.transitManeuverBonus;
        if (statKey === 'combat' && hasDeflectorPlating) bonus += 8;
        if (statKey === 'combat' && hasQuadTurrets) bonus += 10;
        if (statKey === 'combat') bonus += formationBonuses.transitCombatBonus + modularBonuses.encounterCombatBonus;
        checkChancePct = clamp(54 + (statVal - choice.statCheck.threshold) * 2 + bonus, 20, 96);
      }
      return {
        ...choice,
        label: interp(choice.label),
        successText: interp(choice.successText),
        failText: interp(choice.failText),
        checkChancePct,
        canAfford: !choice.costCredits || state.credits >= choice.costCredits,
        ticket:{episode:key,choiceId:choice.id,terms:JSON.stringify([state.factionId,state.age,choice.costCredits??0,checkChancePct,choice.statCheck??null,choice.successEffects,choice.failEffects])},
      };
    }),cancel],
  };
}

export function applyFrontierEffects(
  state: CharacterState,
  effects: FrontierChoiceEffects,
  npcId?: string
): { state: CharacterState; deltaTags: string[] } {
  const deltaTags: string[] = [];
  let credits = state.credits;
  let factionRep = state.factionRep;
  let heat = state.galactic_heat;
  let relationships = state.relationships;
  const amenity = getActiveCabinAmenity(state);
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );

  if (effects.credits) {
    credits = credits + effects.credits;
    deltaTags.push(`${effects.credits > 0 ? '+' : ''}${effects.credits} cr`);
  }
  const statMods: Record<string, number> = {};
  if (effects.health) {
    let adjustedHealth = effects.health;
    if (adjustedHealth < 0 && amenity?.id === 'bacta_bunk') {
      adjustedHealth = Math.ceil(adjustedHealth * 0.5);
    }
    if (adjustedHealth < 0 && hasDeflectorPlating) {
      adjustedHealth = Math.ceil(adjustedHealth * 0.6);
    }
    statMods.health = adjustedHealth;
    deltaTags.push(`${adjustedHealth > 0 ? '+' : ''}${adjustedHealth} Health`);
  }
  if (effects.morale) {
    statMods.morale = effects.morale;
    deltaTags.push(`${effects.morale > 0 ? '+' : ''}${effects.morale} Morale`);
  }
  if (effects.intellect) {
    statMods.intellect = effects.intellect;
    deltaTags.push(`${effects.intellect > 0 ? '+' : ''}${effects.intellect} Intellect`);
  }
  if (effects.combat) {
    statMods.combat = effects.combat;
    deltaTags.push(`${effects.combat > 0 ? '+' : ''}${effects.combat} Combat`);
  }
  if (effects.charisma) {
    statMods.charisma = effects.charisma;
    deltaTags.push(`${effects.charisma > 0 ? '+' : ''}${effects.charisma} Charisma`);
  }
  if (effects.reputation) {
    factionRep = applyFactionRepDelta(factionRep, state.factionId, effects.reputation);
    deltaTags.push(`${effects.reputation > 0 ? '+' : ''}${effects.reputation} Rep`);
  }
  if (effects.heat) {
    heat = clamp(heat + effects.heat, 0, 100);
    deltaTags.push(`${effects.heat > 0 ? '+' : ''}${effects.heat} Heat`);
  }
  if (effects.npcAffinity && npcId) {
    relationships = relationships.map((r) =>
      r.id === npcId ? { ...r, affinity: clamp(r.affinity + effects.npcAffinity!, 0, 100) } : r
    );
    deltaTags.push(`+${effects.npcAffinity} Bond`);
  }

  const scaled = applyScaledStatMods(state, statMods);

  return {
    state: {
      ...state,
      credits,
      peakCredits: Math.max(state.peakCredits, credits),
      factionRep,
      galactic_heat: heat,
      stats: {
        ...scaled.stats,
        health: Math.max(1, scaled.stats.health),
      },
      statProgress: scaled.statProgress,
      relationships,
    },
    deltaTags,
  };
}

export function resolveCurrentHyperspaceEncounter(state:CharacterState,choiceId:string,catalog:GameCatalog,rng?:RngFn){
 const choice=getActiveHyperspaceEncounterView(state,catalog)?.choices.find(x=>x.id===choiceId);
 return choice?resolveHyperspaceEncounter(state,choice.ticket,catalog,rng):{state,success:false,passed:false,message:'No such current encounter decision.'};
}
export function resolveHyperspaceEncounter(
  state: CharacterState,
  ticket: MobilityChoiceTicket,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,'voyage-encounter:'+ticket?.choiceId)
): { state: CharacterState; success: boolean; passed: boolean; message: string;neutral?:true } {
  const view = getActiveHyperspaceEncounterView(state, catalog);
  const frontier = ensureFrontierState(state);
  const pending = frontier.pendingTransit;
  if (!view || !pending) {
    return { state, success: false, passed: false, message: 'No active hyperspace encounter.' };
  }
  const choice = view.choices.find((c) => sameMobilityTicket(ticket,c.ticket));
  if (!choice) {
    return { state, success: false, passed: false, message: 'Choice not found.' };
  }
  const episode=transitEpisode(state,pending);
  const observed=episode?recordVoyageAttempt(state,episode.attempt):frontier.voyageAttempts;
  if(choice.id==='voyage_cancel'){
   const receipt=episode?passageReceipt(state,episode.destination,episode.visit,episode.hyperlane,episode.attempt,episode.fare,episode.ap,'cancelled'):undefined;
   return {state:{...state,frontier:{...frontier,...(observed?{voyageAttempts:observed}:{}),...(receipt?{lastVoyageReceipt:receipt}:{}),pendingTransit:null}},success:true,passed:false,neutral:true,message:'Interrupted voyage closed without landing, refund, or reward.'};
  }
  if(view.recovery)return {state,success:false,passed:false,message:'Review the current recovery option.'};
  if (choice.costCredits && state.credits < choice.costCredits) {
    return {
      state,
      success: false,
      passed: false,
      message: `Need ${choice.costCredits} credits for this choice.`,
    };
  }

  let workingState: CharacterState = choice.costCredits
    ? { ...state, credits: state.credits - choice.costCredits }
    : state;

  const passed =
    choice.checkChancePct === null ? true : rng() * 100 < choice.checkChancePct;
  const effects = passed ? choice.successEffects : choice.failEffects;
  const applied = applyFrontierEffects(workingState, effects);
  workingState = applied.state;

  const narrative = passed ? choice.successText : choice.failText;
  const deltaStr = applied.deltaTags.length > 0 ? ` (${applied.deltaTags.join(' · ')})` : '';
  const encounterSummary = `${narrative}${deltaStr}`;

  const worldArrival = recordWorldArrivalOnTravel(workingState, pending.destinationPlanetId, catalog);
  const receipt=passageReceipt(state,pending.destinationPlanetId,worldArrival.visit,pending.routeId,episode!.attempt,episode!.fare,episode!.ap,'landed');
  workingState = {
    ...workingState,
    currentPlanetId: pending.destinationPlanetId,
    expansionState: logArrival(workingState, pending.destinationPlanetId, catalog,receipt),
    worldStory: worldArrival.worldStory,
    frontier: {
      ...ensureFrontierState(workingState),
      ...(observed?{voyageAttempts:observed}:{}),lastVoyageReceipt:receipt,
      pendingTransit: null,
    },
    chronicle: prependChronicle(makeChronicle(
        workingState,
        'hyperspace_enc',
        passed ? 'life' : 'career',
        `In Transit to ${view.destinationPlanetName}: ${view.title}`,
        `${encounterSummary} ${worldArrival.returnProse}`
      ), workingState.chronicle),
  };

  const settled = settleArrivingSmugglingContracts(
    workingState,
    pending.destinationPlanetId,
    pending.routeId,
    catalog
  );
  workingState = settled.state;

  const fullMessage =
    settled.deliveredCount > 0
      ? `${encounterSummary} ${settled.summaryNote}`
      : encounterSummary;

  return {
    state: noteSettlementArrival(state,workingState,catalog),
    success: true,
    passed,
    message: fullMessage,
  };
}
